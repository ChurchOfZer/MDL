<?php
declare(strict_types=1);

/** @var Router $router */

// The contact form of the footer: the message is emailed to every administrator, and not kept on the site.
$router->post('/contact', static function (): array {
    $in = Http::input();
    $v = new V($in);
    $name = $v->str('name', 2, 100);
    $email = $v->email();
    $message = $v->str('message', 10, 5000);
    $v->check();
    // A field people do not see: only programs that fill in every field send something in it.
    if (!empty($in['leave_empty'])) {
        throw new HttpError(422, 'Votre message n\'a pas été envoyé. Rechargez la page et réessayez.');
    }
    Throttle::hit('contact:' . Http::ip(), 5, 3600);
    Throttle::hit('contact', 40, 3600); // all visitors together, so that the administrators are not flooded
    $name = trim(preg_replace('/\s+/u', ' ', $name) ?? '');
    if (!Emails::contact($name, $email, str_replace("\r\n", "\n", $message), Auth::user())) {
        throw new HttpError(502, 'Votre message n\'a pas pu être envoyé. Réessayez dans quelques minutes.');
    }
    return Http::created(['ok' => true]);
});
