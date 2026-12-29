<?php
declare(strict_types=1);

/**
 * Reads the inbox of a mailbox over IMAP, with no library.
 * Read-only: the mailbox is opened with EXAMINE and messages are fetched with PEEK, so nothing is
 * deleted, moved or marked as read. The same messages can be read in any mail program.
 */
final class Imap
{
    /** Longest literal accepted from the server (a message is only read up to MailMessage::MAX_BYTES). */
    private const MAX_LITERAL = 4 * 1024 * 1024;

    /** @var resource */
    private $fp;
    private int $tag = 0;

    public function __construct(string $host, int $port, string $encryption, string $user, #[SensitiveParameter] string $password)
    {
        $remote = ($encryption === 'ssl' ? 'ssl://' : 'tcp://') . "$host:$port";
        $context = stream_context_create(['ssl' => ['verify_peer' => true, 'verify_peer_name' => true, 'peer_name' => $host]]);
        $fp = @stream_socket_client($remote, $errno, $errstr, 10, STREAM_CLIENT_CONNECT, $context);
        if (!$fp) {
            throw new RuntimeException("IMAP connection to $remote failed: $errstr");
        }
        $this->fp = $fp;
        stream_set_timeout($fp, 15);
        if (!str_starts_with($this->line(), '* OK')) {
            throw new RuntimeException('IMAP greeting refused');
        }
        $this->command('AUTHENTICATE PLAIN', base64_encode("\0$user\0$password"));
        $this->command('EXAMINE INBOX');
    }

    public function close(): void
    {
        try {
            $this->command('LOGOUT');
        } catch (RuntimeException) {
            // Everything needed was already read.
        }
        fclose($this->fp);
    }

    /** Messages received since the day before $ts (IMAP only searches by day, in the server's time zone). @return int[] */
    public function uidsSince(int $ts): array
    {
        $uids = [];
        foreach ($this->command('UID SEARCH SINCE ' . gmdate('d-M-Y', $ts - 86400)) as $r) {
            if (preg_match('/^\* SEARCH((?: \d+)+)/', $r['line'], $m)) {
                array_push($uids, ...array_map('intval', explode(' ', trim($m[1]))));
            }
        }
        sort($uids);
        return $uids;
    }

    /** The given header fields of several messages. @return array<int, array{received: int, head: string}> by uid */
    public function heads(array $uids, array $fields): array
    {
        $heads = [];
        foreach (array_chunk($uids, 100) as $some) {
            $set = implode(',', array_map('intval', $some));
            foreach ($this->command("UID FETCH $set (UID INTERNALDATE BODY.PEEK[HEADER.FIELDS (" . implode(' ', $fields) . ')])') as $r) {
                if (preg_match('/\bUID (\d+)/', $r['line'], $uid) && preg_match('/INTERNALDATE "([^"]+)"/', $r['line'], $date)) {
                    $heads[(int) $uid[1]] = ['received' => strtotime(trim($date[1])) ?: time(), 'head' => $r['literals'][0] ?? ''];
                }
            }
        }
        return $heads;
    }

    /** The start of a message, headers included. */
    public function message(int $uid, int $maxBytes): string
    {
        foreach ($this->command("UID FETCH $uid (UID BODY.PEEK[]<0.$maxBytes>)") as $r) {
            if (preg_match("/\\bUID $uid\\b/", $r['line'])) {
                return $r['literals'][0] ?? '';
            }
        }
        return '';
    }

    /**
     * Sends a command and reads up to its final answer.
     * @param string|null $continuation sent when the server asks for the rest (never written in an error)
     * @return array<array{line: string, literals: string[]}> the untagged answers
     */
    private function command(string $command, #[SensitiveParameter] ?string $continuation = null): array
    {
        $tag = 'a' . ++$this->tag;
        $this->write("$tag $command\r\n");
        $answers = [];
        while (true) {
            $line = $this->line();
            $literals = [];
            // "{123}" at the end of a line: the next 123 bytes are raw data, then the line goes on.
            while (preg_match('/\{(\d+)\}$/', $line, $m)) {
                $literals[] = $this->bytes((int) $m[1]);
                $line = substr($line, 0, -strlen($m[0])) . '{}' . $this->line();
            }
            if (str_starts_with($line, '+') && $continuation !== null) {
                $this->write("$continuation\r\n");
                $continuation = null;
            } elseif (str_starts_with($line, "$tag ")) {
                if (!str_starts_with($line, "$tag OK")) {
                    throw new RuntimeException('IMAP ' . strtok($command, ' ') . ' failed: ' . substr($line, strlen($tag) + 1, 200));
                }
                return $answers;
            } else {
                $answers[] = ['line' => $line, 'literals' => $literals];
            }
        }
    }

    private function write(#[SensitiveParameter] string $data): void
    {
        if (fwrite($this->fp, $data) !== strlen($data)) {
            throw new RuntimeException('IMAP connection lost');
        }
    }

    private function line(): string
    {
        $line = '';
        do {
            $part = fgets($this->fp, 8192);
            if ($part === false) {
                throw new RuntimeException('IMAP connection lost or too slow');
            }
            $line .= $part;
        } while (!str_ends_with($part, "\n"));
        return rtrim($line, "\r\n");
    }

    private function bytes(int $length): string
    {
        if ($length > self::MAX_LITERAL) {
            throw new RuntimeException('IMAP answer too large');
        }
        $data = '';
        while (strlen($data) < $length) {
            $part = fread($this->fp, min(65536, $length - strlen($data)));
            if ($part === false || $part === '') {
                throw new RuntimeException('IMAP connection lost or too slow');
            }
            $data .= $part;
        }
        return $data;
    }
}
