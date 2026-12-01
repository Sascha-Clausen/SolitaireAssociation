import level001 from './level-001.json';
import level002 from './level-002.json';
import level003 from './level-003.json';

/**
 * The static level index.
 *
 * Levels are bundled as JSON so Metro can resolve them without dynamic `require` calls. The
 * entries stay untyped on purpose: `JsonLevelRepository` validates them before they become
 * `LevelDefinition` values.
 */
export const SHIPPED_LEVEL_DATA: readonly unknown[] = [level001, level002, level003];
