<?php
declare(strict_types=1);

/**
 * Membership applications ("candidatures").
 *
 * Status flow:
 *   unverified --(applicant clicks email link)--> pending
 *   (co-opted by a member: created directly as pending)
 *   pending --(every current porte-parole approves)--> accepted --(applicant signs up)--> account created
 *   pending --(any porte-parole refuses)--> refused   (the applicant may apply again)
 *   pending|refused|unverified --(ban)--> banned --(unban)--> refused
 *
 * While it is pending, a porte-parole may ask the applicant to say more (see question). The applicant answers
 * by email, to the mailbox of the site (config mail.inbox), and collectAnswers adds the answer to the application.
 *
 * The signup link is a separate token, issued only on acceptance.
 */
final class Applications
{
    /** An answer is looked for during this many days after the question. */
    private const ANSWER_DAYS = 90;

    public static function find(int $id): ?array
    {
        return Db::one('SELECT * FROM account_requests WHERE id = ?', [$id]);
    }

    public static function bySignupToken(mixed $token): array
    {
        if (!Util::isToken($token)) {
            throw new HttpError(400, 'Ce lien d\'inscription est invalide.');
        }
        $req = Db::one('SELECT * FROM account_requests WHERE signup_token_hash = ?', [Util::hash($token)]);
        if (!$req || $req['status'] !== 'accepted' || $req['user_id'] || Util::ts($req['signup_token_expires_at']) < time()) {
            throw new HttpError(400, 'Ce lien d\'inscription est invalide ou a expiré. Demandez à un porte-parole de vous en renvoyer un.');
        }
        return $req;
    }

    public static function log(int|string $requestId, ?int $userId, string $action, ?string $at = null): void
    {
        Db::insert('request_events', [
            'request_id' => (int) $requestId,
            'user_id' => $userId,
            'action' => $action,
            'created_at' => $at ?? Util::now(),
        ]);
    }

    /** Ids of current porte-parole who approved since the application was (re)submitted. */
    public static function approvals(array $req): array
    {
        $rows = Db::all(
            "SELECT DISTINCT e.user_id FROM request_events e JOIN users u ON u.id = e.user_id
             WHERE e.request_id = ? AND e.action = 'approve' AND e.created_at >= ? AND u.certification = 'PP'",
            [$req['id'], $req['submitted_at'] ?? $req['created_at']]
        );
        return array_map('intval', array_column($rows, 'user_id'));
    }

    public static function maybeAccept(array $req): bool
    {
        if ($req['status'] !== 'pending') {
            return false;
        }
        $ppCount = (int) Db::val("SELECT COUNT(*) FROM users WHERE certification = 'PP'");
        if ($ppCount === 0 || count(self::approvals($req)) < $ppCount) {
            return false;
        }
        self::accept($req);
        return true;
    }

    /** Re-run unanimity after the set of porte-parole changes. */
    public static function recheckPending(): void
    {
        foreach (Db::all("SELECT * FROM account_requests WHERE status = 'pending'") as $req) {
            self::maybeAccept($req);
        }
    }

    public static function accept(array $req): void
    {
        Db::update('account_requests', ['status' => 'accepted', 'decided_at' => Util::now(), 'updated_at' => Util::now()], 'id = ?', [$req['id']]);
        self::log((int) $req['id'], null, 'accepted');
        self::sendInvite($req);
    }

    public static function sendInvite(array $req): void
    {
        $token = Util::token();
        Db::update('account_requests', [
            'signup_token_hash' => Util::hash($token),
            'signup_token_expires_at' => Util::now(30 * 86400),
            'updated_at' => Util::now(),
        ], 'id = ?', [$req['id']]);
        Emails::accepted($req, Util::url('/inscription/' . $token));
    }

    public static function notifyPPs(array $req): void
    {
        $referrer = $req['referrer_id'] ? Users::find((int) $req['referrer_id']) : null;
        Emails::newApplication($req, $referrer);
    }

    // ---- Questions to the applicant, answered by email --------------------------

    /** The mailbox that receives the answers, or null while it isn't set up. */
    public static function inbox(): ?string
    {
        $address = (string) Config::get('mail.inbox.address', '');
        $ready = (string) Config::get('mail.inbox.password', '') !== '' || Config::get('mail.transport', 'log') === 'log';
        return $address !== '' && $ready ? $address : null;
    }

    /** The question proposed to the porte-parole, who can change its subject and text before sending it. */
    public static function questionPreview(array $req): array
    {
        return Emails::questionText($req, $req['referrer_id'] ? Users::find((int) $req['referrer_id']) : null) + [
            'from' => (string) Config::get('mail.from_name', 'Mouvement des Libertariens'),
            'to' => $req['email'],
            'reply_to' => self::inbox(),
        ];
    }

    public static function question(array $req, int $userId, string $subject, string $text): void
    {
        $inbox = self::inbox();
        if (!$inbox) {
            throw new HttpError(503, 'La boîte aux lettres qui reçoit les réponses n\'est pas encore configurée.');
        }
        if (Db::val("SELECT id FROM request_messages WHERE request_id = ? AND direction = 'out' AND created_at > ?", [$req['id'], Util::now(-60)])) {
            throw HttpError::conflict('Une question vient déjà d\'être envoyée à ce candidat.');
        }
        $id = Mailer::newId();
        if (!Emails::question($req['email'], $subject, $text, $inbox, $id)) {
            throw new HttpError(502, 'L\'email n\'est pas parti. Réessayez dans un instant.');
        }
        Db::insert('request_messages', [
            'request_id' => $req['id'],
            'direction' => 'out',
            'user_id' => $userId,
            'email' => $req['email'],
            'message_hash' => Util::hash($id),
            'body' => $text,
            'created_at' => Util::now(),
        ]);
        self::log($req['id'], $userId, 'question');
    }

    /**
     * Reads the mailbox, adds the new answers to their applications and tells the porte-parole and administrators.
     * Returns how many were added. Run by cli/collect-answers.php, and each time the page is opened.
     * An answer is recognised by the id of our message, which mail programs repeat, or else by its sender.
     */
    public static function collectAnswers(): int
    {
        $questions = Db::all(
            "SELECT m.request_id, m.message_hash, m.created_at, m.email FROM request_messages m
             WHERE m.direction = 'out' AND m.created_at >= ? ORDER BY m.created_at, m.id",
            [Util::now(-self::ANSWER_DAYS * 86400)]
        );
        $host = (string) Config::get('mail.inbox.host', '');
        if (!$questions || !self::inbox() || $host === '') {
            return 0;
        }
        $imap = new Imap(
            $host,
            (int) Config::get('mail.inbox.port', 993),
            (string) Config::get('mail.inbox.encryption', 'ssl'),
            (string) Config::get('mail.inbox.address'),
            (string) Config::get('mail.inbox.password')
        );
        $new = [];
        try {
            self::addNewAnswers($imap, $questions, $new);
        } finally {
            // Those already added are told even if the mailbox stopped answering: they won't be new next time.
            foreach ($new as $requestId => $texts) {
                Emails::newAnswer(self::find($requestId), implode("\n\n", $texts));
            }
        }
        $imap->close();
        return array_sum(array_map('count', $new));
    }

    /** @param array<int, string[]> $new filled with the answers added, by application */
    private static function addNewAnswers(Imap $imap, array $questions, array &$new): void
    {
        $byHash = array_column($questions, null, 'message_hash');
        $uids = $imap->uidsSince(Util::ts($questions[0]['created_at']));
        $heads = $imap->heads($uids, ['FROM', 'DATE', 'MESSAGE-ID', 'IN-REPLY-TO', 'REFERENCES', 'AUTO-SUBMITTED', 'PRECEDENCE', 'LIST-ID', 'X-AUTOREPLY', 'X-AUTORESPOND']);
        foreach ($heads as $uid => $head) {
            $headers = MailMessage::headers($head['head']);
            if (MailMessage::isAutomatic($headers)) {
                continue;
            }
            $from = MailMessage::address($headers['from'] ?? '');
            $question = null;
            foreach (MailMessage::answeredIds($headers) as $id) {
                $question = $byHash[Util::hash($id)] ?? $question;
            }
            if (!$question && $from !== '') {
                foreach ($questions as $q) {
                    if (mb_strtolower($q['email']) === $from && Util::ts($q['created_at']) <= $head['received']) {
                        $question = $q;
                    }
                }
            }
            $hash = Util::hash($headers['message-id'] ?? "$from {$head['received']} " . ($headers['date'] ?? ''));
            if (!$question || Db::val('SELECT id FROM request_messages WHERE message_hash = ?', [$hash])) {
                continue;
            }
            $text = MailMessage::text($imap->message($uid, MailMessage::MAX_BYTES));
            $requestId = (int) $question['request_id'];
            if (self::addAnswer($requestId, $from, $hash, $text, gmdate('Y-m-d H:i:s', $head['received']))) {
                $new[$requestId][] = self::answerText($text);
            }
        }
    }

    /** What the applicant wrote, without our message quoted under it. */
    private static function answerText(string $body): string
    {
        return MailMessage::withoutQuote($body, 'Mouvement des Libertariens');
    }

    private static function addAnswer(int $requestId, string $from, string $hash, string $text, string $at): bool
    {
        try {
            Db::tx(static function () use ($requestId, $from, $hash, $text, $at): void {
                Db::insert('request_messages', [
                    'request_id' => $requestId,
                    'direction' => 'in',
                    'user_id' => null,
                    'email' => mb_substr($from, 0, 190),
                    'message_hash' => $hash,
                    'body' => $text,
                    'created_at' => $at,
                ]);
                self::log($requestId, null, 'answer', $at);
            });
            return true;
        } catch (PDOException $e) {
            // The mailbox was read twice at the same time: the other request has just added this answer.
            if (Db::val('SELECT id FROM request_messages WHERE message_hash = ?', [$hash])) {
                return false;
            }
            throw $e;
        }
    }

    /** The messages exchanged with each applicant, oldest first. @return array<int, array[]> by application */
    private static function messages(): array
    {
        $messages = [];
        foreach (Db::all('SELECT m.*, r.email AS applicant, u.first_name, u.last_name FROM request_messages m
                          JOIN account_requests r ON r.id = m.request_id LEFT JOIN users u ON u.id = m.user_id
                          ORDER BY m.created_at, m.id') as $m) {
            $in = $m['direction'] === 'in';
            $text = $in ? self::answerText($m['body']) : $m['body'];
            $messages[(int) $m['request_id']][] = [
                'id' => (int) $m['id'],
                'direction' => $m['direction'],
                'by' => $m['user_id'] ? "{$m['first_name']} {$m['last_name']}" : null,
                // Told only when the answer comes from another address than the application's.
                'email' => $in && mb_strtolower($m['email']) !== mb_strtolower($m['applicant']) ? $m['email'] : null,
                'text' => $text,
                'full' => $in && mb_strlen($text) < mb_strlen($m['body']) - 20 ? $m['body'] : null,
                'at' => Util::iso($m['created_at']),
            ];
        }
        return $messages;
    }

    /** List for the porte-parole review screen. */
    public static function listing(): array
    {
        $requests = Db::all('SELECT * FROM account_requests ORDER BY COALESCE(submitted_at, created_at) DESC');
        $events = Db::all('SELECT e.request_id, e.user_id, e.action, e.created_at, u.first_name, u.last_name, u.certification
                           FROM request_events e LEFT JOIN users u ON u.id = e.user_id ORDER BY e.created_at, e.id');
        $byRequest = [];
        foreach ($events as $e) {
            $byRequest[(int) $e['request_id']][] = $e;
        }
        $messages = self::messages();
        $people = [];
        foreach (Db::all('SELECT id, first_name, last_name, username, certification FROM users') as $u) {
            $people[(int) $u['id']] = $u;
        }

        return array_map(static function (array $r) use ($byRequest, $people, $messages): array {
            $since = $r['submitted_at'] ?? $r['created_at'];
            $history = [];
            $approvals = [];
            foreach ($byRequest[(int) $r['id']] ?? [] as $e) {
                $history[] = [
                    'action' => $e['action'],
                    'by' => $e['user_id'] ? trim("{$e['first_name']} {$e['last_name']}") : null,
                    'at' => Util::iso($e['created_at']),
                ];
                if ($e['action'] === 'approve' && $e['created_at'] >= $since && $e['user_id'] && ($e['certification'] ?? '') === 'PP') {
                    $approvals[(int) $e['user_id']] = true;
                }
            }
            $ref = $r['referrer_id'] ? ($people[(int) $r['referrer_id']] ?? null) : null;
            return [
                'id' => (int) $r['id'],
                'email' => $r['email'],
                'first_name' => $r['first_name'],
                'last_name' => $r['last_name'],
                'motivations' => $r['motivations'],
                'status' => $r['status'],
                'has_account' => $r['user_id'] !== null,
                'referrer' => $ref ? ['id' => (int) $ref['id'], 'name' => "{$ref['first_name']} {$ref['last_name']}", 'certification' => $ref['certification']] : null,
                'approvals' => array_keys($approvals),
                'messages' => $messages[(int) $r['id']] ?? [],
                'history' => $history,
                'created_at' => Util::iso($r['created_at']),
                'submitted_at' => Util::iso($r['submitted_at']),
                'decided_at' => Util::iso($r['decided_at']),
                'invite_expires_at' => $r['status'] === 'accepted' && !$r['user_id'] ? Util::iso($r['signup_token_expires_at']) : null,
            ];
        }, $requests);
    }
}
