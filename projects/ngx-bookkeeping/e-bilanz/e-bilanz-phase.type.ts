/**
 * How far the E-Bilanz of a fiscal year is filed, which step of filing it opens at: not prepared, prepared before the
 * books changed, prepared, prepared with an accepted test of the same content, or filed.
 */
export type EBilanzPhase = 'unprepared' | 'outdated' | 'prepared' | 'tested' | 'filed';
