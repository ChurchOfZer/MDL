<?php
declare(strict_types=1);

/** Saves the order chosen by an administrator for a table with a "position" column, or for one section of it. */
final class Order
{
    /** @param mixed $ids every id of the table (or of the section), in the new order */
    public static function save(string $table, mixed $ids, string $conflict, ?string $section = null): void
    {
        if (!is_array($ids) || !array_is_list($ids) || array_filter($ids, static fn(mixed $id): bool => !is_int($id) || $id < 1)) {
            throw new HttpError(422, 'Liste invalide.');
        }
        $positions = array_map('intval', array_column(Db::all("SELECT id, position FROM $table" . ($section === null ? '' : ' WHERE section = ?'), $section === null ? [] : [$section]), 'position', 'id'));
        $existing = array_keys($positions);
        $given = array_unique($ids);
        sort($existing);
        sort($given);
        if (count($given) !== count($ids) || $given !== $existing) {
            throw HttpError::conflict($conflict);
        }
        Db::tx(static function () use ($table, $ids, $positions): void {
            foreach ($ids as $i => $id) {
                if ($positions[$id] !== $i) {
                    Db::exec("UPDATE $table SET position = ? WHERE id = ?", [$i, $id]);
                }
            }
        });
    }
}
