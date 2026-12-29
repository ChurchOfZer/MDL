<?php
declare(strict_types=1);

/**
 * The page of an article (/blog/{slug}, or /en/blog/{slug} for its English version), as social networks and search engines read it: they don't run JavaScript, so
 * its title, summary and picture are written in the page. It is the app's own index.html, with other tags.
 */
final class PostPage
{
    private const WIDTH = 1200;
    private const HEIGHT = 630;
    private const SITE = 'Mouvement des Libertariens';

    /** @return array{0: string, 1: bool} the HTML, and whether the article exists and is published */
    public static function html(string $slug, bool $english = false): array
    {
        $index = dirname(__DIR__, 2) . '/index.html';
        if (!is_file($index)) {
            throw HttpError::notFound('Page introuvable.');
        }
        $html = (string) file_get_contents($index);
        try {
            $post = Posts::find($slug);
            $twin = $post && Posts::english($post);
            if ($post && $english) {
                $post = Posts::english($post);
            }
            // A draft must not show here, even by its title: the app itself shows it to administrators.
            return $post && $post['published'] ? [self::withTags($html, $post, $english, $twin), true] : [$html, false];
        } catch (Throwable $e) {
            Log::error($e);
            return [$html, true]; // the general tags are better than no page
        }
    }

    private static function withTags(string $html, array $post, bool $english, bool $twin): string
    {
        $post = Posts::summary($post);
        $e = static fn(string $s): string => htmlspecialchars($s, ENT_QUOTES);
        $french = Util::url('/blog/' . $post['slug']);
        $rows = [
            'og:type' => 'article',
            'og:locale' => $english ? 'en_US' : 'fr_FR',
            'og:site_name' => self::SITE,
            'og:title' => $post['title'],
            'og:description' => $post['excerpt'],
            'og:url' => $english ? Util::url('/en/blog/' . $post['slug']) : $french,
        ] + self::pictureTags($post, $english) + [
            'article:published_time' => $post['created_at'],
            'article:modified_time' => $post['updated_at'],
        ];
        $tags = '';
        foreach (array_filter($rows) as $name => $value) {
            $tags .= "\n    <meta property=\"$name\" content=\"{$e((string) $value)}\" />";
        }
        $tags .= "\n    <meta name=\"twitter:card\" content=\"summary_large_image\" />";

        if ($twin) {
            $tags .= "\n    <link rel=\"alternate\" hreflang=\"fr\" href=\"{$e($french)}\" />\n    <link rel=\"alternate\" hreflang=\"en\" href=\"{$e(Util::url('/en/blog/' . $post['slug']))}\" />";
        }
        if ($english) {
            $html = str_replace('<html lang="fr">', '<html lang="en">', $html);
        }

        $html = preg_replace('#\s*<meta (?:property="og:[^"]*"|name="twitter:[^"]*") content="[^"]*" />#', '', $html);
        $html = preg_replace_callback('#<title>[^<]*</title>#', static fn(): string => '<title>' . $e($post['title']) . ' · ' . self::SITE . "</title>$tags", $html, 1);
        return preg_replace_callback('#(<meta name="description" content=")[^"]*#', static fn(array $m): string => $m[1] . $e($post['excerpt']), $html, 1);
    }

    private static function pictureTags(array $post, bool $english): array
    {
        $cover = (string) $post['cover_url'];
        if (str_starts_with($cover, 'https://')) {
            return ['og:image' => $cover, 'og:image:alt' => $post['title']]; // on another site: as it is
        }
        return [
            'og:image' => Util::url('/' . (self::picture($cover) ?? ($english ? 'partage/en-blog.jpg' : 'partage/blog.jpg'))),
            'og:image:type' => 'image/jpeg',
            'og:image:width' => self::WIDTH,
            'og:image:height' => self::HEIGHT,
            'og:image:alt' => $post['title'],
        ];
    }

    /** The cover of an article in the shape networks expect, made the first time it is asked for. Null without a cover. */
    private static function picture(string $cover): ?string
    {
        $source = Uploads::path(ltrim($cover, '/'));
        if ($source === null) {
            return null;
        }
        $path = self::pathFor($cover);
        if (Uploads::path(Uploads::url($path)) === null) {
            try {
                $img = Images::decode((string) file_get_contents($source));
            } catch (HttpError) {
                return null; // e.g. an animated WebP
            }
            // Photos (3:2) and screens (16:10) are cropped, as in the list of the blog; squares and portraits are shown whole.
            Uploads::replace($path, LinkPreviews::tile(Memes::upright($img, $source), self::WIDTH, self::HEIGHT, 1.49));
        }
        return Uploads::url($path);
    }

    /** Forgets the picture made from a cover that is no longer used. If another article has it, it will be made again. */
    public static function forget(?string $cover): void
    {
        if ($cover) {
            Uploads::delete(Uploads::url(self::pathFor($cover)));
        }
    }

    private static function pathFor(string $cover): string
    {
        return 'partage/' . substr(sha1(ltrim($cover, '/')), 0, 20) . '.jpg';
    }
}
