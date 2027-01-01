// Generated from schema/v1/system-api.schema.json by `npm run schema:types`. Do not edit.

/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "SemanticVersion".
 */
export type SemanticVersion = string;
/**
 * Host API version the plugin needs: <major>.<minor>.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "ApiVersion".
 */
export type ApiVersion = string;
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "Locale".
 */
export type Locale = string;
/**
 * Id of an entry: <system id>:<entry type>:<slug>.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "EntryId".
 */
export type EntryId = string;
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "Slug".
 */
export type Slug = string;
/**
 * Dice in the notation NdS with an optional keep (khN, klN) and a modifier, such as 1d20, 2d20kh1 or 3d6+2.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "DiceExpression".
 */
export type DiceExpression = string;
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "RollTableTotal".
 */
export type RollTableTotal = number;
/**
 * One thing a row gives: a text, an entry, money or a roll on another table.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "RollTableResult".
 */
export type RollTableResult =
  | {
      text: LocalizedText;
    }
  | {
      entry: EntryId;
      count?: RollTableCount;
    }
  | {
      money: DiceExpression;
      /**
       * Multiplies the roll of money, such as 2d6 times 100.
       */
      times?: number;
      currency: LocalizedText;
    }
  | {
      table: EntryId;
      count?: RollTableCount;
    };
/**
 * How many, a fixed number or dice to roll for it.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "RollTableCount".
 */
export type RollTableCount = number | DiceExpression;
/**
 * A decision the player makes. Never a text such as 'choose A or B'.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "Choice".
 */
export type Choice = {
  id: Slug;
  type: 'pick' | 'assign' | 'roll' | 'table' | 'budget';
} & Choice1;
export type Choice1 = PickChoice | AssignChoice | RollChoice | TableChoice | BudgetChoice;
/**
 * Pick a number of options or entries.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "PickChoice".
 */
export type PickChoice = ChoiceBase & {
  type: 'pick';
  count: Count;
  /**
   * @minItems 1
   */
  options?: ChoiceOption[];
  from?: EntryFilter;
  /**
   * Role of a picked entry, such as proficiency.
   */
  grantAs?: string;
  /**
   * Ids of rests of the sheet after which a player may change this choice of a finished character. Only on a choice of the workflow of the kind create or of an entry, whose options open no further choices. Since API 1.23.
   *
   * @minItems 1
   */
  changeAt?: Slug[];
  /**
   * Occasions on which a player may change this choice of a finished character, each with its own amount. Never together with changeAt, which is the short form without count and feature. Since API 1.28.
   *
   * @minItems 1
   */
  changes?: ChoiceChange[];
  /**
   * Choices of the same name within a character are one list and share the amount of `changes`. The ones that offer the same options are one field. Since API 1.28. Since API 1.53 they may offer different options, each choice then keeps its own field.
   */
  list?: string;
} & PickChoice1;
/**
 * How many: an exact number or a range.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "Count".
 */
export type Count =
  | number
  | {
      min: number;
      max: number;
    };
/**
 * What an entry, an option or a progression step gives a character.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "Grant".
 */
export type Grant = {
  type: 'entry' | 'value' | 'resource' | 'currency' | 'choice';
} & Grant1;
export type Grant1 = EntryGrant | ValueGrant | ResourceGrant | CurrencyGrant | ChoiceGrant;
/**
 * Key of a numeric value of a character, such as an attribute or a resource.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "ValueKey".
 */
export type ValueKey = string;
export type PickChoice1 = unknown;
/**
 * Assign the numbers of one pattern to distinct targets, such as +2/+1 or +1/+1/+1, or a standard array.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "AssignChoice".
 */
export type AssignChoice = ChoiceBase & {
  type: 'assign';
  /**
   * @minItems 1
   */
  targets: ValueKey[];
  /**
   * @minItems 1
   */
  patterns: number[][];
  /**
   * Add to the target (default) or set it.
   */
  mode?: 'add' | 'set';
};
/**
 * Roll dice for values, in order or arranged freely.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "RollChoice".
 */
export type RollChoice = ChoiceBase & {
  type: 'roll';
  dice: DiceExpression;
  /**
   * @minItems 1
   */
  targets: ValueKey[];
  arrange?: 'in-order' | 'free';
};
/**
 * Roll one or more dice and look the result up in a table. Each row matches every die.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "TableChoice".
 */
export type TableChoice = ChoiceBase & {
  type: 'table';
  /**
   * @minItems 1
   */
  dice: DiceExpression[];
  /**
   * @minItems 1
   */
  rows: TableRow[];
  /**
   * The player may pick a row instead of rolling.
   */
  allowPick?: boolean;
};
/**
 * Spend points on targets, such as point buy or karma.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "BudgetChoice".
 */
export type BudgetChoice = ChoiceBase & {
  type: 'budget';
  budget: number;
  mustSpendAll?: boolean;
  /**
   * @minItems 1
   */
  items: BudgetItem[];
};
/**
 * A roll an entry offers, resolved by the plugin.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "Roll".
 */
export type Roll = {
  id: Slug;
  type: 'attack' | 'save' | 'check' | 'damage' | 'duality' | 'roll-under' | 'pool';
} & Roll1;
export type Roll1 = AttackRoll | SaveRoll | CheckRoll | DamageRoll | DualityRoll | RollUnderRoll | PoolRoll;
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "AttackRoll".
 */
export type AttackRoll = RollBase & {
  type: 'attack';
  stat: ValueKey;
  dice?: DiceExpression;
  proficient?: boolean;
  damage?: DamageRoll[];
};
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "DamageRoll".
 */
export type DamageRoll = RollBase & {
  type: 'damage';
  dice: DiceExpression;
  stat?: ValueKey;
  damageType?: Slug;
};
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "SaveRoll".
 */
export type SaveRoll = RollBase & {
  type: 'save';
  stat: ValueKey;
  dice?: DiceExpression;
  difficulty?: number;
  onSuccess?: 'none' | 'half';
};
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "CheckRoll".
 */
export type CheckRoll = RollBase & {
  type: 'check';
  stat: ValueKey;
  dice?: DiceExpression;
  skill?: EntryId;
  difficulty?: number;
};
/**
 * Two dice of the same size compared with each other, such as hope and fear.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "DualityRoll".
 */
export type DualityRoll = RollBase & {
  type: 'duality';
  stat: ValueKey;
  sides?: number;
  difficulty?: number;
};
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "RollUnderRoll".
 */
export type RollUnderRoll = RollBase & {
  type: 'roll-under';
  stat: ValueKey;
  dice?: DiceExpression;
};
/**
 * A pool of dice that counts hits.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "PoolRoll".
 */
export type PoolRoll = RollBase & {
  type: 'pool';
  /**
   * @minItems 1
   */
  pool: ValueKey[];
  sides?: number;
  hitOn?: number;
  threshold?: number;
};
/**
 * A condition a character must meet, evaluated by the core: all, any, not, a minimum value or an entry it has.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "Prerequisite".
 */
export type Prerequisite =
  | {
      /**
       * @minItems 1
       */
      all: Prerequisite[];
    }
  | {
      /**
       * @minItems 1
       */
      any: Prerequisite[];
    }
  | {
      not: Prerequisite;
    }
  | {
      value: ValueKey;
      min: number;
    }
  | {
      has: EntryId;
    };
/**
 * A part of an entry that applies as a whole: a field, a key at the top of data or one language of a text. Since API 1.49.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "EntryPart".
 */
export type EntryPart = string;
/**
 * Path into the character or the derived stats, such as values.str or entries:item.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "BindPath".
 */
export type BindPath = string;
/**
 * An icon of the app by its name, or a shape of the plugin's own as path data, for a condition or an entry type. API 1.22.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "Icon".
 */
export type Icon =
  | {
      name: IconName;
    }
  | {
      path: IconPath;
    };
/**
 * Name of a built-in icon. API 1.22.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "IconName".
 */
export type IconName =
  | 'skull'
  | 'heart'
  | 'heart-crack'
  | 'heart-pulse'
  | 'brain'
  | 'bone'
  | 'hand'
  | 'footprints'
  | 'bandage'
  | 'eye'
  | 'eye-off'
  | 'ear'
  | 'ear-off'
  | 'volume-off'
  | 'moon'
  | 'sun'
  | 'flame'
  | 'snowflake'
  | 'droplet'
  | 'wind'
  | 'cloud-fog'
  | 'waves'
  | 'zap'
  | 'biohazard'
  | 'bomb'
  | 'shield'
  | 'shield-off'
  | 'swords'
  | 'target'
  | 'anchor'
  | 'link'
  | 'lock'
  | 'snail'
  | 'bed'
  | 'ghost'
  | 'angry'
  | 'frown'
  | 'sparkles'
  | 'hourglass'
  | 'feather'
  | 'crown'
  | 'flask-conical';
/**
 * SVG path data on a grid of 24 x 24, drawn as a line and not filled. API 1.22.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "IconPath".
 */
export type IconPath = string;
/**
 * A section of the sheet or a part of the app.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "HeaderBlock".
 */
export type HeaderBlock =
  | {
      section: Slug;
    }
  | {
      part: 'avatar' | 'name' | 'status' | 'rests' | 'hitPoints';
    };
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "HexColor".
 */
export type HexColor = string;
/**
 * Key of a field in the data of a stat block.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "StatblockFieldId".
 */
export type StatblockFieldId = string;
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "StatblockOptionId".
 */
export type StatblockOptionId = string;
/**
 * Path into the data of the entry, such as components.material.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "DataPath".
 */
export type DataPath = string;
/**
 * text (default): a string or a number as it is. signed: a number with its sign. fraction: 0.125, 0.25 and 0.5 as 1/8, 1/4 and 1/2. flags: the labels of the flags that are true. price (since API 1.31): an object with a number amount and a currency, a key of currencies, such as 75 GP. An app that does not know a format shows nothing.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "EntryViewFormat".
 */
export type EntryViewFormat = string;
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "EntryViewId".
 */
export type EntryViewId = string;
/**
 * An item from the compendium or one with its own name.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "InventoryItem".
 */
export type InventoryItem =
  | {
      entry: EntryId;
      quantity: number;
      /**
       * With a quantity above 1, one of them is equipped.
       */
      equipped?: boolean;
      /**
       * Only one item per slot can be equipped.
       */
      slot?: string;
      note?: string;
      /**
       * States of the item by the id of itemState. With a quantity above 1, one of them has it. The stats have the key if the item offers the state. Since API 1.32.
       */
      states?: {
        [k: string]: boolean;
      };
      /**
       * Only from deriveStats: why this character cannot switch a state of the item on, also while it is on. Since API 1.32.
       */
      stateLocks?: {
        [k: string]: Explanation;
      };
      /**
       * Id of an entry: <system id>:<entry type>:<slug>.
       */
      holds?: string;
    }
  | {
      name: string;
      quantity: number;
      note?: string;
    };
/**
 * One thing an order gives: a text, an entry for the inventory or money for the purse. Since API 1.56.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "HoldingYield".
 */
export type HoldingYield =
  | {
      text: LocalizedText;
    }
  | {
      entry: EntryId;
      count?: RollTableCount;
    }
  | {
      money: RollTableCount;
      /**
       * Multiplies the money, such as 2d6 times 100.
       */
      times?: number;
      /**
       * Key of a numeric value of a character, such as an attribute or a resource.
       */
      currency: string;
    };
/**
 * What an order or an event gave, already rolled. Since API 1.56.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "TurnResult".
 */
export type TurnResult =
  | {
      text: LocalizedText;
    }
  | {
      entry: EntryId;
      count: number;
    }
  | {
      money: CraftingPrice;
    };
/**
 * A named mark of an action with either an entry or a text that explains it. Since API 1.27.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "ActionMark".
 */
export type ActionMark =
  | {
      label: ShortText;
      entry: EntryId;
    }
  | {
      label: ShortText;
      description: Explanation;
    };
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "RollOutcome".
 */
export type RollOutcome = 'critical-success' | 'success' | 'partial' | 'failure' | 'critical-failure';
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "ChoiceIssues".
 */
export type ChoiceIssues = ChoiceIssue[];
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "GoldenCase".
 */
export type GoldenCase = {
  name: string;
  operation: PluginOperation;
  seed: number;
  locale?: Locale;
  input: unknown;
  expected?: unknown;
  /**
   * Expected start of the error message instead of a result.
   */
  error?: string;
} & GoldenCase1;
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "PluginOperation".
 */
export type PluginOperation =
  | 'deriveStats'
  | 'resolveRoll'
  | 'validateChoices'
  | 'advanceCost'
  | 'migrate'
  | 'describeRolls'
  | 'difficulty'
  | 'options'
  | 'validateStep'
  | 'readStatblock'
  | 'describeStatblock'
  | 'describeOptions'
  | 'migrateStatblock'
  | 'statblockChoices'
  | 'crafting'
  | 'holding'
  | 'hazard'
  | 'additionTerms';
export type GoldenCase1 = unknown;
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "GoldenCases".
 */
export type GoldenCases = GoldenCase[];
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "RollDescriptions".
 */
export type RollDescriptions = RollDescription[];
/**
 * <entry id>#<choice id>, or <workflow id>#<choice id> for a choice of a step. The own choices of a further pick of the same option end with its number, such as @2, since API 1.61.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "ChoiceKey".
 */
export type ChoiceKey = string;
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "StepIssues".
 */
export type StepIssues = StepIssue[];
/**
 * The choices of a stat block, in the order the app shows them. Since API 1.46.
 *
 * @maxItems 50
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "StatblockChoices".
 */
export type StatblockChoices = StatblockChoice[];
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "StatblockMarks".
 */
export type StatblockMarks = StatblockOptionId[];
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "StatblockRows".
 */
export type StatblockRows = StatblockRow[];
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "ImageFile".
 */
export type ImageFile = string;
/**
 * Days of building, 0 when it is there at once.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "HoldingDays".
 */
export type HoldingDays = number;
/**
 * An entry is locked with a reason or open in one or more ways. Since API 1.65.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "AdditionEntryTerms".
 */
export type AdditionEntryTerms =
  | {
      /**
       * Why the character cannot get the entry now, localized by the plugin.
       */
      locked: string;
    }
  | {
      /**
       * @minItems 1
       * @maxItems 10
       */
      ways: AdditionWay[];
    };

/**
 * Contract of the rule system plugin API v1. Every type is a definition in $defs.
 */
export interface SystemApiV1 {
  manifest?: PluginManifest;
  pack?: PluginPack;
  characterDraft?: CharacterDraft;
  derivedStats?: DerivedStats;
  rollRequest?: RollRequest;
  rollResult?: RollResult;
  choiceIssues?: ChoiceIssues;
  advanceRequest?: AdvanceRequest;
  migrateRequest?: MigrateRequest;
  goldenCases?: GoldenCases;
  contentPack?: ContentPack;
  prerequisite?: Prerequisite;
  rollDescriptionRequest?: RollDescriptionRequest;
  rollDescriptions?: RollDescriptions;
  difficultyRequest?: DifficultyRequest;
  difficultyResult?: DifficultyResult;
  stepRequest?: StepRequest;
  stepOptions?: StepOptions;
  stepIssues?: StepIssues;
  statblockReadRequest?: StatblockReadRequest;
  statblockChoices?: StatblockChoices;
  statblockData?: StatblockData;
  statblockDescribeRequest?: StatblockDescribeRequest;
  statblockView?: StatblockView;
  migrateStatblockRequest?: MigrateStatblockRequest;
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "PluginManifest".
 */
export interface PluginManifest {
  /**
   * The rule system id of the plugin.
   */
  id: string;
  version: SemanticVersion;
  api: ApiVersion;
  name: LocalizedText;
  description?: LocalizedText;
  languages: Locale[];
  /**
   * An SPDX license expression or 'proprietary'.
   */
  license: string;
  authors?: string[];
  homepage?: string;
  /**
   * The plugin gets the ids of the entries that a choice offers, in StepRequest.offered. Since API 1.55.
   */
  offeredEntries?: boolean;
  /**
   * Up to this level the app creates a character: it goes through the workflow of the kind create and then through one of the kind advance per level. Without it the creation has no level-ups. Since API 1.57.
   */
  maxStartLevel?: number;
}
/**
 * Text per locale. English is required, it is the fallback.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "LocalizedText".
 */
export interface LocalizedText {
  [k: string]: string;
}
/**
 * The data shipped with a plugin: its entries and the declarative sheet, workflows and theme.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "PluginPack".
 */
export interface PluginPack {
  entries: Entry[];
  /**
   * Labels, limits and defaults of the values a character has.
   */
  values?: {
    [k: string]: ValueDefinition;
  };
  sheet?: Sheet;
  workflows?: Workflow[];
  /**
   * Switches a game master sets per campaign. Since API 1.21.
   */
  ruleOptions?: RuleOption[];
  /**
   * What may be given to a finished character outside its choices. Since API 1.21.
   */
  additionKinds?: AdditionKind[];
  theme?: Theme;
  statblock?: Statblock;
  loot?: Loot;
  crafting?: Crafting;
  holding?: Holding;
  hazards?: Hazards;
  /**
   * Which items of the inventory may hold an entry, such as a page with a text on it. The first rule whose items match counts. Since API 1.65.
   *
   * @maxItems 50
   */
  itemContents?: ItemContent[];
  attribution?: LocalizedText2;
  initiative?: Initiative;
  rarity?: Rarity;
  entryViews?: EntryViews;
  /**
   * Names and icons of the entry types, in the order the app shows the types. A type without an item keeps the name and place the app gives it. Since API 1.41.
   *
   * @maxItems 100
   */
  entryTypes?: EntryTypeDefinition[];
  /**
   * The data values of a type a reader can filter by, in display order. They count for every entry of the system, also for those of content packs.
   *
   * @maxItems 100
   */
  facets?: FacetDefinition[];
}
/**
 * A rule element: a class, background, item, spell, skill, augmentation and so on.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "Entry".
 */
export interface Entry {
  id: EntryId;
  /**
   * Former ids of this entry. They keep leading to it. Each has the rule system and the type of the entry and is no entry of the same pack.
   *
   * @minItems 1
   */
  replaces?: EntryId[];
  /**
   * Leaves the entry out of the compendium list while nothing narrows it, such as for generated variants of one item. Search, filters and links still show it. Since API 1.43.
   */
  unlisted?: boolean;
  type: Slug;
  name: LocalizedText;
  description?: LocalizedText;
  summary?: ShortText;
  wordForms?: WordForms;
  listForms?: ListForms;
  tags?: Slug[];
  params?: EntryParams;
  capacity?: Capacity;
  /**
   * What one of this entry holds, such as the parts of a pack. The player can unpack it into its parts. Since API 1.36.
   *
   * @minItems 1
   */
  contents?: ContentsPart[];
  rollTable?: RollTable;
  choices?: Choice[];
  grants?: Grant[];
  progression?: Progression;
  rolls?: Roll[];
  data?: SystemData;
  prerequisites?: Prerequisite;
  /**
   * Where the entry is printed. The first source is the primary one.
   *
   * @minItems 1
   */
  sources?: EntrySource[];
  /**
   * The text of the entry in another source, such as the SRD wording where it differs from the book.
   */
  variants?: EntryVariant[];
  image?: EntryImage;
  /**
   * Languages the entry has no text in on purpose. Its text comes from the SRD of the plugin in this language, else it falls back to the original language.
   */
  untranslated?: Locale[];
  /**
   * Parts that a book leaves out on purpose, such as data.choices, image or description.de. Every other part that a book lacks comes from the SRD of the plugin. Since API 1.49.
   *
   * @minItems 1
   */
  omits?: EntryPart[];
  /**
   * Version of the entry shape. Missing means 1.
   */
  schemaVersion?: number;
}
/**
 * A short text per locale, such as a name. English is required.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "ShortText".
 */
export interface ShortText {
  [k: string]: string;
}
/**
 * Further forms of a name per locale, such as inflections and compounds. Texts link them like the name. A locale without forms has none, there is no fallback to another one. Since API 1.37.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "WordForms".
 */
export interface WordForms {
  /**
   * @minItems 1
   * @maxItems 200
   */
  [k: string]: string[];
}
/**
 * Short names per locale that only count in a list of terms, never in running text. A locale without forms has none, there is no fallback to another one. Since API 1.37.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "ListForms".
 */
export interface ListForms {
  /**
   * @minItems 1
   * @maxItems 200
   */
  [k: string]: string[];
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "EntryParams".
 */
export interface EntryParams {
  rating?: RatingParam;
}
/**
 * The entry takes a rating when it is added to a character, such as cyberware rating 1 to 6.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "RatingParam".
 */
export interface RatingParam {
  min: number;
  max: number;
  default?: number;
}
/**
 * The space an entry takes and the slots it offers to other entries.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "Capacity".
 */
export interface Capacity {
  /**
   * Units the entry uses in a slot. Default 1.
   */
  size?: number;
  slots?: Slot[];
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "Slot".
 */
export interface Slot {
  id: Slug;
  label?: LocalizedText;
  size: number;
  accepts?: EntryFilter;
}
/**
 * Selects entries. All given conditions must match. Of anyTags one is enough, exceptIds are left out.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "EntryFilter".
 */
export interface EntryFilter {
  /**
   * @minItems 1
   */
  types?: Slug[];
  /**
   * @minItems 1
   */
  tags?: Slug[];
  /**
   * @minItems 1
   */
  anyTags?: Slug[];
  /**
   * @minItems 1
   */
  ids?: EntryId[];
  /**
   * @minItems 1
   */
  exceptIds?: EntryId[];
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "ContentsPart".
 */
export interface ContentsPart {
  entry: EntryId;
  quantity: number;
}
/**
 * A random table of an entry: the game master rolls the dice and the app reads the row of the total. Since API 1.54.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "RollTable".
 */
export interface RollTable {
  dice: DiceExpression;
  /**
   * @minItems 1
   * @maxItems 1000
   */
  rows: RollTableRow[];
}
/**
 * The results of one total or a range of totals of the dice.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "RollTableRow".
 */
export interface RollTableRow {
  when:
    | RollTableTotal
    | {
        min: RollTableTotal;
        max: RollTableTotal;
      };
  /**
   * @minItems 1
   * @maxItems 50
   */
  results: RollTableResult[];
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "ChoiceBase".
 */
export interface ChoiceBase {
  id?: Slug;
  label?: LocalizedText;
  description?: LocalizedText;
  /**
   * Step of the progression track where the choice is made.
   */
  level?: number;
  optional?: boolean;
  /**
   * Id of an entry: <system id>:<entry type>:<slug>.
   */
  feature?: string;
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "ChoiceOption".
 */
export interface ChoiceOption {
  id: Slug;
  label?: LocalizedText;
  description?: LocalizedText;
  summary?: ShortText;
  grants?: Grant[];
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "EntryGrant".
 */
export interface EntryGrant {
  type: 'entry';
  entry: EntryId;
  /**
   * Role of the entry, such as proficiency, expertise or equipped.
   */
  as?: string;
  quantity?: number;
  rating?: number;
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "ValueGrant".
 */
export interface ValueGrant {
  type: 'value';
  target: ValueKey;
  amount: number;
  mode?: 'add' | 'set' | 'min' | 'max';
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "ResourceGrant".
 */
export interface ResourceGrant {
  type: 'resource';
  resource: ValueKey;
  max: number;
  recharge?: Slug;
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "CurrencyGrant".
 */
export interface CurrencyGrant {
  type: 'currency';
  currency: Slug;
  amount: number;
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "ChoiceGrant".
 */
export interface ChoiceGrant {
  type: 'choice';
  choice: Choice;
}
/**
 * One occasion on which a choice can change. Since API 1.28.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "ChoiceChange".
 */
export interface ChoiceChange {
  /**
   * Id of a rest of the sheet, or of a workflow of the kind advance.
   */
  at: string;
  /**
   * At most this many new picks per list. Without it, all of them may change.
   */
  count?: number;
  /**
   * Id of an entry: <system id>:<entry type>:<slug>.
   */
  feature?: string;
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "TableRow".
 */
export interface TableRow {
  /**
   * @minItems 1
   */
  when: (
    | number
    | {
        min: number;
        max: number;
      }
  )[];
  result: ChoiceOption;
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "BudgetItem".
 */
export interface BudgetItem {
  target: ValueKey;
  min: number;
  /**
   * Total cost to reach min, min+1, ... The last index is the maximum.
   *
   * @minItems 1
   */
  costs: number[];
}
/**
 * How an entry grows along a track, such as a class table by level.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "Progression".
 */
export interface Progression {
  track: Slug;
  max?: number;
  /**
   * @minItems 1
   */
  steps: ProgressionStep[];
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "ProgressionStep".
 */
export interface ProgressionStep {
  at: number;
  grants?: Grant[];
  choices?: Choice[];
  values?: {
    [k: string]: number;
  };
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "RollBase".
 */
export interface RollBase {
  id?: Slug;
  label?: LocalizedText;
  bonus?: number;
  data?: SystemData;
}
/**
 * System specific data. The core never reads it, only the plugin script does.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "SystemData".
 */
export interface SystemData {
  [k: string]: unknown;
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "EntrySource".
 */
export interface EntrySource {
  /**
   * Id of a source declared in the content pack manifest.
   */
  source: string;
  page?: number;
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "EntryVariant".
 */
export interface EntryVariant {
  source: Slug;
  name?: LocalizedText;
  description: LocalizedText;
  summary?: ShortText;
  wordForms?: WordForms;
  listForms?: ListForms;
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "EntryImage".
 */
export interface EntryImage {
  /**
   * File name in the images folder of the content pack.
   */
  file: string;
  alt?: LocalizedText;
  credit?: string;
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "ValueDefinition".
 */
export interface ValueDefinition {
  label: LocalizedText;
  abbreviation?: LocalizedText;
  min?: number;
  max?: number;
  /**
   * The value a new character starts with.
   */
  default?: number;
  /**
   * The entry with the rule that explains the value, such as a sense or the armor class. Since API 1.25.
   */
  entry?: EntryId;
}
/**
 * Declarative character sheet, rendered by the app. Sections without a tab stay visible above the tabs.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "Sheet".
 */
export interface Sheet {
  /**
   * @minItems 1
   */
  tabs?: SheetTab[];
  /**
   * @minItems 1
   */
  sections: SheetSection[];
  print?: SheetPrint;
  /**
   * @minItems 1
   */
  rests?: SheetRest[];
  header?: SheetHeader;
  /**
   * Groups of actions, in the order of their filters and headings. Since API 1.23.
   *
   * @minItems 1
   * @maxItems 20
   */
  actionGroups?: ActionGroup[];
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "SheetTab".
 */
export interface SheetTab {
  id: Slug;
  label: LocalizedText;
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "SheetSection".
 */
export interface SheetSection {
  id: Slug;
  label: LocalizedText;
  description?: LocalizedText;
  /**
   * Id of the tab the section belongs to.
   */
  tab?: string;
  /**
   * Where a section without a tab is shown. Default main. preview (API 1.44) is not on the sheet and not printed, only beside the steps of the workflows that name the section in preview.
   */
  area?: 'header' | 'start' | 'side' | 'main' | 'preview';
  layout?: 'grid' | 'list' | 'columns';
  /**
   * @minItems 1
   */
  fields: SheetField[];
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "SheetField".
 */
export interface SheetField {
  id: Slug;
  label?: LocalizedText;
  /**
   * aliases shows the further names of the character and is bound to aliases, since API 1.30. notes shows notes of the player and is bound to notes or, since API 1.34, to notes.<id>, the group of that id in play.noteGroups.
   */
  widget:
    | 'number'
    | 'stat'
    | 'resource'
    | 'track'
    | 'text'
    | 'markdown'
    | 'entries'
    | 'roll'
    | 'tags'
    | 'condition-monitor'
    | 'slot-grid'
    | 'pool-roller'
    | 'hit-points'
    | 'experience'
    | 'toggle'
    | 'resource-list'
    | 'value-list'
    | 'conditions'
    | 'attacks'
    | 'inventory'
    | 'notes'
    | 'ability'
    | 'actions'
    | 'aliases';
  bind: BindPath;
  /**
   * Path into the character or the derived stats, such as values.str or entries:item.
   */
  max?: string;
  /**
   * Id of one of the character's own rolls.
   */
  roll?: string;
  /**
   * Widget ability: ids of the character's own rolls that belong to the bound value.
   *
   * @minItems 1
   */
  rolls?: Slug[];
  /**
   * Widget entries: how many facts of the description, such as casting time and range, are shown with each entry.
   */
  facts?: number;
  /**
   * Widget resource-list: the uses are collected, such as failed saving throws, so the used ones are counted instead of what is left.
   */
  marks?: boolean;
  /**
   * Widget entries: leaves out entries the character has only in these roles, such as a proficiency.
   *
   * @minItems 1
   */
  exceptRoles?: string[];
  /**
   * Widget entries: shows only entries the character has in one of these roles.
   *
   * @minItems 1
   */
  roles?: string[];
  /**
   * Widget entries: groups the entries by their level, with a label per level.
   */
  groupLabels?: {
    [k: string]: LocalizedText;
  };
  /**
   * Widget entries: shows the groups of the stats as tables with rolls, one per group. Not together with facts or groupLabels, and only one field of a sheet has it. Since API 1.33.
   */
  table?: boolean;
  /**
   * Widget entries with table, since API 1.33, or in a section of the area preview, since API 1.44: the word beside the origin of an entry, by the role the character has it in.
   */
  roleLabels?: {
    [k: string]: LocalizedText;
  };
  /**
   * Widgets resource-list and value-list: leaves out these keys and everything below them.
   *
   * @minItems 1
   */
  except?: ValueKey[];
  /**
   * Shows only the matching entries. Read by the widgets conditions and inventory, and by entries since API 1.25.
   */
  from?: EntryFilter;
  /**
   * Leaves the field out while it has nothing to show.
   */
  hideEmpty?: boolean;
  /**
   * Widget value-list: the values are yes or no, so only the labels of those above 0 are shown.
   */
  flags?: boolean;
  /**
   * Widget conditions: the highest level of conditions that have levels.
   */
  levels?: {
    [k: string]: number;
  };
  /**
   * Widget conditions: the icon of a condition, by the id of the condition. API 1.22.
   */
  icons?: {
    [k: string]: Icon;
  };
  /**
   * How the value can be changed: as an override of the calculation, or as a value tracked while playing.
   */
  edit?: 'override' | 'play';
  /**
   * Widgets number, stat, resource and text: writes the sign of a number, such as +2, on the sheet, in its overviews and in print. Since API 1.51.
   */
  signed?: boolean;
  action?: Roll;
  itemState?: ItemState;
}
/**
 * A state that players switch per item in the inventory, such as charged. Read by the widget inventory, on at most one field of the sheet. id is the key in InventoryItem.states. label names the switch and the mark, title the group and its filter, description is the hint under the group. With limit, stats.resources[limit.resource].max is the number of places, a missing resource means none, and limit.reason is the sentence when all are taken. With single, only one of several items of one entry can have the state, and single is the sentence that says so. Since API 1.32.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "ItemState".
 */
export interface ItemState {
  id: Slug;
  label: ShortText;
  title: ShortText;
  description?: Explanation;
  limit?: {
    resource: ValueKey;
    reason: Explanation;
  };
  single?: Explanation;
}
/**
 * A short explanation per locale. English is required.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "Explanation".
 */
export interface Explanation {
  [k: string]: string;
}
/**
 * Layout of the printed character sheet. Without it the app prints the sections of the sheet one below the other.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "SheetPrint".
 */
export interface SheetPrint {
  /**
   * @minItems 1
   * @maxItems 10
   */
  pages: PrintPage[];
}
/**
 * A page in units of its own. The app scales it to the paper.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "PrintPage".
 */
export interface PrintPage {
  width: number;
  height: number;
  /**
   * @minItems 1
   */
  blocks: PrintBlock[];
}
/**
 * A framed area of the page. Its parts stand below each other.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "PrintBlock".
 */
export interface PrintBlock {
  id: Slug;
  x: number;
  y: number;
  width: number;
  height: number;
  label?: LocalizedText;
  /**
   * Shape of the frame. Default panel.
   */
  frame?: 'panel' | 'oval' | 'shield' | 'none';
  /**
   * @minItems 1
   */
  parts: PrintPart[];
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "PrintPart".
 */
export interface PrintPart {
  kind: 'fields' | 'ability' | 'attacks' | 'entries' | 'checks' | 'slots' | 'spells' | 'inventory' | 'text' | 'actions';
  label?: LocalizedText;
  /**
   * Height in units. Parts without one share the rest of the block.
   */
  height?: number;
  /**
   * Path into the character or the derived stats, such as values.str or entries:item.
   */
  bind?: string;
  /**
   * Kinds fields, checks, slots and text: the values.
   *
   * @minItems 1
   */
  fields?: PrintField[];
  /**
   * Kind ability: ids of the character's own rolls that belong to the score.
   *
   * @minItems 1
   */
  rolls?: Slug[];
  /**
   * Kinds attacks and spells: number of lines to show at least, blank ones included. A longer list makes room as the README says under Print.
   */
  rows?: number;
  /**
   * Kind entries: number of columns.
   */
  columns?: number;
  /**
   * Kind entries: only entries the character has in one of these roles.
   *
   * @minItems 1
   */
  roles?: string[];
  /**
   * Kinds entries and spells: leaves out entries the character has only in these roles.
   *
   * @minItems 1
   */
  exceptRoles?: string[];
  /**
   * Kind entries: only entries with one of these tags.
   *
   * @minItems 1
   */
  tags?: Slug[];
  prefix?: LocalizedText1;
  /**
   * Kind entries: prints the short text after the name of an entry. Since API 1.35.
   */
  summaries?: boolean;
  /**
   * Kind entries: also lists the traits that the description of the entry names in bold italics.
   */
  traits?: boolean;
  /**
   * Kind slots: a resource whose uses belong to the field with the number of a value, such as the slots of a warlock.
   */
  pool?: {
    bind: BindPath;
    position: BindPath;
  };
}
/**
 * A value with its label. Without a bind it is an empty line to write on. x and y count from the area below a one-line heading of the block.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "PrintField".
 */
export interface PrintField {
  id: Slug;
  label?: LocalizedText;
  /**
   * Path into the character or the derived stats, such as values.str or entries:item.
   */
  bind?: string;
  x?: number;
  y?: number;
  width?: number;
  /**
   * Where the label stands. Default below.
   */
  labelAt?: 'above' | 'below' | 'right';
  /**
   * Size of the value. Default medium.
   */
  size?: 'small' | 'medium' | 'large';
  /**
   * Writes the sign of the number.
   */
  signed?: boolean;
  /**
   * Number of marks to tick off. With a bind, that many of them are filled.
   */
  marks?: number;
  /**
   * Id of an entry: <system id>:<entry type>:<slug>.
   */
  entry?: string;
  /**
   * The mark is filled when an item is equipped in this slot.
   */
  slot?: string;
}
/**
 * Text per locale. English is required, it is the fallback.
 */
export interface LocalizedText1 {
  [k: string]: string;
}
/**
 * A rest, applied by the app to the play values without the plugin.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "SheetRest".
 */
export interface SheetRest {
  id: Slug;
  label: LocalizedText;
  description?: LocalizedText;
  /**
   * The words of this rest. It gives back every resource whose recharge or recharges names one of them: all of it, or the greatest amount of the matching entries.
   *
   * @minItems 1
   */
  recharge: Slug[];
  /**
   * Values tracked while playing that the rest removes.
   *
   * @minItems 1
   */
  clears?: ValueKey[];
  /**
   * Conditions that lose one level.
   *
   * @minItems 1
   */
  lowersConditions?: EntryId[];
  spend?: RestSpend;
  /**
   * Kinds of dice the player can spend, each with a resource of its own. Never together with spend, which is the short form for one kind. Since API 1.50.
   *
   * @minItems 1
   */
  spends?: RestSpend[];
}
/**
 * Dice of one kind that the player can spend: each die of the resource restores its roll plus the bonus, at least 1.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "RestSpend".
 */
export interface RestSpend {
  resource: ValueKey;
  restores: ValueKey;
  sides: ValueKey;
  bonus: ValueKey;
}
/**
 * Places sections of this sheet in the header above all others. Each place names the id of a section. A section in the header ignores its area, cannot be on a tab and takes one place only. API 1.20.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "SheetHeader".
 */
export interface SheetHeader {
  /**
   * One line about who the character is. Takes fields of the widgets text, entries and number. None of them can have edit.
   */
  identity?: string;
  /**
   * The way to the next level.
   */
  progress?: string;
  /**
   * Section with exactly one field of the widget hit-points. Its other fields stand in the same card.
   */
  hitPoints?: string;
  /**
   * Replaces the card of the hit points while they are 0. Needs hitPoints.
   */
  atZero?: string;
  /**
   * The most important values, conditions and toggles.
   *
   * @minItems 1
   * @maxItems 4
   */
  core?: Slug[];
  layout?: HeaderLayout;
}
/**
 * Rows of columns of blocks. What the layout does not name is missing from the header, only the name of the character and its menu are always there. API 1.26.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "HeaderLayout".
 */
export interface HeaderLayout {
  /**
   * From top to bottom.
   *
   * @minItems 1
   * @maxItems 6
   */
  rows: HeaderRow[];
  /**
   * The ids of all columns, in their order for small screens.
   *
   * @minItems 1
   */
  compact?: Slug[];
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "HeaderRow".
 */
export interface HeaderRow {
  /**
   * From left to right.
   *
   * @minItems 1
   * @maxItems 4
   */
  columns: HeaderColumn[];
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "HeaderColumn".
 */
export interface HeaderColumn {
  id: Slug;
  /**
   * Default normal.
   */
  width?: 'narrow' | 'normal' | 'wide';
  /**
   * From top to bottom. An avatar with other blocks in its column stands to their left; when the head has one column, beside the first of them only.
   *
   * @minItems 1
   * @maxItems 8
   */
  blocks: HeaderBlock[];
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "ActionGroup".
 */
export interface ActionGroup {
  id: Slug;
  label: ShortText;
}
/**
 * A guided flow such as character creation, level up or a rest, rendered by the app.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "Workflow".
 */
export interface Workflow {
  id: Slug;
  label: LocalizedText;
  kind?: 'create' | 'advance' | 'rest' | 'custom';
  when?: Prerequisite;
  /**
   * @minItems 1
   */
  steps: WorkflowStep[];
  /**
   * Ids of the sheet sections shown with the current values next to every step.
   *
   * @minItems 1
   */
  preview?: Slug[];
  /**
   * Gives some entries, such as classes, a level of their own. A choice of this workflow decides which of them rises. The level is counted from the choices and never stored, the first entry also has every level without a pick. What an entry gives has the level of that entry. The entries of characterLevel, such as feats, and what they give have the level of the character instead, since API 1.63. Only on one workflow of the kind advance. Since API 1.50.
   */
  entryLevels?: {
    /**
     * Id of the choice of this workflow that picks exactly one entry, the one that rises.
     */
    choice: string;
    entries: EntryFilter;
    characterLevel?: EntryFilter;
    /**
     * What every such entry except the first one leaves out, also in the steps of its progression, and gives instead.
     */
    later?: {
      /**
       * Roles whose granted entries and whose picks are left out.
       *
       * @minItems 1
       */
      withoutRoles?: Slug[];
      /**
       * Ids of choices that are left out.
       *
       * @minItems 1
       */
      withoutChoices?: Slug[];
      /**
       * Field in the data of the entry with the grants and choices that it gives instead.
       */
      data?: string;
    };
  };
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "WorkflowStep".
 */
export interface WorkflowStep {
  id: Slug;
  label: LocalizedText;
  description?: LocalizedText;
  kind: 'select-entry' | 'choices' | 'values' | 'equipment' | 'review' | 'text';
  /**
   * Leaves the step out while the plugin offers no choice in it.
   */
  hideEmpty?: boolean;
  when?: Prerequisite;
  entries?: EntryFilter;
  /**
   * Choices of the step itself. Their selection key is <workflow id>#<choice id>.
   *
   * @minItems 1
   */
  choices?: Choice[];
  /**
   * Kind values: the inputs. Kind review: the most important values, shown read-only.
   */
  values?: ValueKey[];
  /**
   * Text fields of a step of kind text, stored in CharacterDraft.data.details.<id>.
   *
   * @minItems 1
   */
  fields?: WorkflowField[];
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "WorkflowField".
 */
export interface WorkflowField {
  id: Slug;
  label: LocalizedText;
  /**
   * Id of the sheet section the field belongs to. The section lists it with a field bound to data.details.<id>. Since API 1.30.
   */
  section?: string;
  multiline?: boolean;
  maxLength?: number;
  /**
   * Offered values. Without options the field is free text.
   *
   * @minItems 1
   */
  options?: WorkflowFieldOption[];
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "WorkflowFieldOption".
 */
export interface WorkflowFieldOption {
  id: Slug;
  label: LocalizedText;
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "RuleOption".
 */
export interface RuleOption {
  id: Slug;
  label: LocalizedText;
  description: LocalizedText;
  default: boolean;
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "AdditionKind".
 */
export interface AdditionKind {
  id: Slug;
  label: LocalizedText;
  from: EntryFilter1;
  /**
   * Role of an added entry, such as speaker.
   */
  as?: string;
  /**
   * The player of the character also adds entries of this kind in a campaign, such as a found spell. Without it only the game master does. Since API 1.62.
   */
  ownerMayAdd?: boolean;
  /**
   * The hook additionTerms decides for each character whether the kind is offered and on which terms its entries are open. Without it the kind works as before and the hook is never called for it. Since API 1.65.
   */
  terms?: boolean;
  /**
   * The coins the costs of this kind are paid with. Required when a way of the hook additionTerms has a cost. The smallest has the value 1 and every value divides the next larger one. Since API 1.65.
   *
   * @minItems 1
   * @maxItems 20
   */
  currencies?: CraftingCurrency[];
}
/**
 * Selects entries. All given conditions must match. Of anyTags one is enough, exceptIds are left out.
 */
export interface EntryFilter1 {
  /**
   * @minItems 1
   */
  types?: Slug[];
  /**
   * @minItems 1
   */
  tags?: Slug[];
  /**
   * @minItems 1
   */
  anyTags?: Slug[];
  /**
   * @minItems 1
   */
  ids?: EntryId[];
  /**
   * @minItems 1
   */
  exceptIds?: EntryId[];
}
/**
 * A coin that pays for material. Its key is the value of the character that counts these coins, tracked while playing. Since API 1.52.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "CraftingCurrency".
 */
export interface CraftingCurrency {
  key: ValueKey;
  label: LocalizedText;
  /**
   * Worth in the smallest unit.
   */
  value: number;
}
/**
 * Overrides of known design tokens, per color scheme, and a heading font from a fixed list. Applies to plugin displays only. Checked for WCAG AA contrast. surface-tint is deprecated: it is accepted and ignored.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "Theme".
 */
export interface Theme {
  tokens?: {
    accent?: ThemeColor;
    'accent-hover'?: ThemeColor;
    'accent-soft'?: ThemeColor;
    'accent-text'?: ThemeColor;
    brand?: ThemeColor;
    'brand-soft'?: ThemeColor;
    'accent-contrast'?: ThemeColor;
    'surface-tint'?: ThemeColor;
    surface?: ThemeColor1;
    border?: ThemeColor2;
    divider?: ThemeColor3;
    header?: ThemeColor4;
    'header-text'?: ThemeColor5;
  };
  headingFont?: 'sans' | 'serif' | 'mono';
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "ThemeColor".
 */
export interface ThemeColor {
  dark: HexColor;
  light: HexColor;
}
/**
 * Background of a plugin display. Raised areas, hover, muted text and status colors on it are derived from it. API 1.18.
 */
export interface ThemeColor1 {
  dark: HexColor;
  light: HexColor;
}
/**
 * Frames. The stronger frame is derived from it. API 1.18.
 */
export interface ThemeColor2 {
  dark: HexColor;
  light: HexColor;
}
/**
 * Lines between rows and sections, else the border. API 1.18.
 */
export interface ThemeColor3 {
  dark: HexColor;
  light: HexColor;
}
/**
 * Bar of a header line of a section, a table or a stat block title. API 1.18.
 */
export interface ThemeColor4 {
  dark: HexColor;
  light: HexColor;
}
/**
 * Text on the header bar, else the text color. Needs header. API 1.18.
 */
export interface ThemeColor5 {
  dark: HexColor;
  light: HexColor;
}
/**
 * The fields of a game master's own stat blocks, rendered by the app as a form.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "Statblock".
 */
export interface Statblock {
  /**
   * Compendium entry types a stat block can be copied from or based on.
   *
   * @minItems 1
   */
  entryTypes: Slug[];
  /**
   * @minItems 1
   */
  fields: StatblockField[];
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "StatblockField".
 */
export interface StatblockField {
  id: StatblockFieldId;
  label: LocalizedText;
  /**
   * text and markdown store a text, number an integer, select an option id, scores { <option>: { score } }, rows [{ id, bonus }].
   */
  widget: 'text' | 'number' | 'select' | 'scores' | 'rows' | 'markdown';
  placeholder?: LocalizedText;
  min?: number;
  max?: number;
  /**
   * Value of a new stat block: an option id of a select, the score of every option of scores.
   */
  default?: string | number;
  /**
   * @minItems 1
   */
  options?: StatblockOption[];
  /**
   * A yes or no mark per option of scores, such as save proficiency. Stored as a list of option ids under this id.
   */
  marks?: {
    id: StatblockFieldId;
    label: LocalizedText;
  };
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "StatblockOption".
 */
export interface StatblockOption {
  id: StatblockOptionId;
  label: LocalizedText;
}
/**
 * What an NPC can carry.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "Loot".
 */
export interface Loot {
  /**
   * Compendium entry types offered as loot.
   *
   * @minItems 1
   */
  entryTypes: Slug[];
}
/**
 * Lets characters make items of the compendium while playing. Without it the app shows nothing about crafting. Since API 1.52.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "Crafting".
 */
export interface Crafting {
  entries: EntryFilter;
  /**
   * The coins that pay for material. The smallest has the value 1 and every value divides the next larger one.
   *
   * @minItems 1
   * @maxItems 20
   */
  currencies: CraftingCurrency[];
}
/**
 * Lets characters own a holding with facilities that take orders turn by turn. The plugin names it. Without it the app shows nothing about holdings. Since API 1.56.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "Holding".
 */
export interface Holding {
  name: LocalizedText;
  plural: LocalizedText;
  facilities: EntryFilter;
  rules?: EntryFilter2;
  /**
   * The coins that pay for facilities and orders. The smallest has the value 1 and every value divides the next larger one.
   *
   * @minItems 1
   * @maxItems 20
   */
  currencies: CraftingCurrency[];
}
/**
 * Selects entries. All given conditions must match. Of anyTags one is enough, exceptIds are left out.
 */
export interface EntryFilter2 {
  /**
   * @minItems 1
   */
  types?: Slug[];
  /**
   * @minItems 1
   */
  tags?: Slug[];
  /**
   * @minItems 1
   */
  anyTags?: Slug[];
  /**
   * @minItems 1
   */
  ids?: EntryId[];
  /**
   * @minItems 1
   */
  exceptIds?: EntryId[];
}
/**
 * Lets a game master put entries without a stat block, such as traps and siege weapons, into an encounter. Without it the app offers none. Since API 1.60.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "Hazards".
 */
export interface Hazards {
  /**
   * Compendium entry types offered as hazards.
   *
   * @minItems 1
   */
  entryTypes: Slug[];
  /**
   * The maximum hit points, an integer in the data of the entry. An entry without a value there has none.
   */
  hitPoints?: string;
}
/**
 * An item whose entry matches items may hold one entry that matches holds. label names the held entry in the inventory. Since API 1.65.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "ItemContent".
 */
export interface ItemContent {
  items: EntryFilter;
  holds: EntryFilter;
  label: LocalizedText;
}
/**
 * Text per locale. English is required, it is the fallback.
 */
export interface LocalizedText2 {
  [k: string]: string;
}
/**
 * How a fight starts. Without it a game master types the values in.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "Initiative".
 */
export interface Initiative {
  /**
   * Dice in the notation NdS with an optional keep (khN, klN) and a modifier, such as 1d20, 2d20kh1 or 3d6+2.
   */
  dice: string;
  /**
   * Key of a numeric value of a character, such as an attribute or a resource.
   */
  value: string;
  /**
   * The id of the character's own roll that decides the initiative. Its dice replace dice and value for a character.
   */
  roll?: string;
  /**
   * Key of a numeric value of a character, such as an attribute or a resource.
   */
  hitPoints?: string;
}
/**
 * Which key in the data of an entry holds its rarity, and what its values mean. The platform owns the colors of the levels.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "Rarity".
 */
export interface Rarity {
  /**
   * The key in the data of the entry, such as rarity. It holds a string or a list of strings; the lowest level of a list counts.
   */
  key: string;
  /**
   * The values with a level. An entry with any other value has no rarity.
   */
  values: {
    [k: string]: RarityValue;
  };
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "RarityValue".
 */
export interface RarityValue {
  /**
   * From 1, the most common, to 6, the rarest.
   */
  level: number;
  name: LocalizedText;
}
/**
 * How the entries of a type are shown, by entry type. A type without a view shows its description and facets.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "EntryViews".
 */
export interface EntryViews {
  [k: string]: EntryView;
}
/**
 * Which values in the data of an entry the app shows. A view with scores looks like a stat block, one without like a card. Facts at the head of the description win over the facts of the view.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "EntryView".
 */
export interface EntryView {
  /**
   * Shown when the description has no subtitle.
   */
  subtitle?: {
    path: DataPath;
    format?: EntryViewFormat;
  };
  facts?: EntryViewFact[];
  badges?: EntryViewBadge[];
  scores?: EntryViewScore[];
  /**
   * Kinds of the entries, such as light armor, in the order of display. An entry belongs to the first group it matches. Since API 1.31.
   */
  groups?: EntryViewGroup[];
  /**
   * Paths into the data of the entry whose numbers order the entries inside a group, ascending, the first path first. Entries without a number come after the others, ties are alphabetical. Since API 1.40.
   *
   * @minItems 1
   */
  sort?: DataPath[];
  /**
   * What the entries of this type belong to, most important first: the list shows the first one in a column of its own. Since API 1.39.
   *
   * @minItems 1
   */
  relations?: EntryViewRelation[];
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "EntryViewFact".
 */
export interface EntryViewFact {
  /**
   * Some ids are reserved. The spell table of a printed sheet reads the facts level, castingTime, range and duration. A field with table shows castingTime and range in the columns of the same name. weight, a number with its unit in the label such as Weight (lb.), and price fill the columns of these names in the inventory.
   */
  id: string;
  label: LocalizedText;
  path: DataPath;
  format?: EntryViewFormat;
  /**
   * For the format flags: the keys of the object at the path, in the order they are shown.
   *
   * @minItems 1
   */
  flags?: EntryViewFlag[];
  /**
   * For the format price: the currencies with the labels they are shown with. Since API 1.31.
   *
   * @minItems 1
   */
  currencies?: EntryViewFlag[];
  /**
   * Path into the data of the entry, such as components.material.
   */
  detail?: string;
  /**
   * Shown only where an entry is one line of a list, not in its own view.
   */
  listOnly?: boolean;
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "EntryViewFlag".
 */
export interface EntryViewFlag {
  key: string;
  label: LocalizedText;
}
/**
 * Shown when the value at the path is true. An entry or a description explains it, never both, since API 1.33.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "EntryViewBadge".
 */
export interface EntryViewBadge {
  /**
   * The spell table of a printed sheet reads the badges concentration, ritual and material.
   */
  id: string;
  label: LocalizedText;
  path: DataPath;
  /**
   * Shown only where an entry is one line of a list, not in its own view.
   */
  listOnly?: boolean;
  /**
   * Id of an entry: <system id>:<entry type>:<slug>.
   */
  entry?: string;
  description?: LocalizedText;
}
/**
 * An attribute. It is left out when there is no number at the path of the score.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "EntryViewScore".
 */
export interface EntryViewScore {
  id: EntryViewId;
  label: LocalizedText;
  score: DataPath;
  modifier?: DataPath;
  save?: DataPath;
}
/**
 * A group of entries by their tags, with at least one of tags and anyTags. All tags must match, of anyTags one is enough. Since API 1.31.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "EntryViewGroup".
 */
export interface EntryViewGroup {
  id: Slug;
  label: LocalizedText;
  /**
   * @minItems 1
   */
  tags?: Slug[];
  /**
   * @minItems 1
   */
  anyTags?: Slug[];
}
/**
 * A facet of the type that the app shows as a relationship of the entry. Since API 1.39.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "EntryViewRelation".
 */
export interface EntryViewRelation {
  /**
   * The key of a facet of this type, declared in facets of the same pack.json.
   */
  facet: string;
  label?: LocalizedText3;
  /**
   * Shows the other direction on the entry that is named. Its facet needs entryType. Without reverse the other entry shows nothing.
   */
  reverse?: {
    label: LocalizedText4;
  };
}
/**
 * Text per locale. English is required, it is the fallback.
 */
export interface LocalizedText3 {
  [k: string]: string;
}
/**
 * Text per locale. English is required, it is the fallback.
 */
export interface LocalizedText4 {
  [k: string]: string;
}
/**
 * What the app calls one entry and several entries of a type, and how it marks them. Without an icon the app keeps its own. Since API 1.41.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "EntryTypeDefinition".
 */
export interface EntryTypeDefinition {
  /**
   * The entry type, such as spell.
   */
  type: string;
  name: ShortText;
  plural: ShortText;
  icon?: Icon;
}
/**
 * Makes one key of the data of an entry type filterable. Its values are strings, numbers, booleans or lists of strings.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "FacetDefinition".
 */
export interface FacetDefinition {
  /**
   * The entry type, such as spell.
   */
  type: string;
  /**
   * The key in the data of the entry, such as level.
   */
  key: string;
  label: LocalizedText;
  /**
   * The values name entries of this type: a whole id, or only its last part (the slug), then of the same system. The app shows and filters them by the name of the entry. Never together with values. Since API 1.39.
   */
  entryType?: string;
  /**
   * Labels of the values, in display order. A value without label is shown as it is. When all values are numbers or fractions, they are sorted as numbers.
   */
  values?: {
    [k: string]: LocalizedText;
  };
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "CharacterDraft".
 */
export interface CharacterDraft {
  systemId: Slug;
  level?: number;
  /**
   * The level the character is created up to, from the first draft on and kept for good. Only for a plugin with maxStartLevel, and only above 1. Since API 1.57.
   */
  startLevel?: number;
  values: {
    [k: string]: number;
  };
  choices: {
    [k: string]: ChoiceSelection;
  };
  entries: CharacterEntry[];
  data?: SystemData;
  play?: CharacterPlay;
  /**
   * Entries given to the finished character outside its choices, only id and as. Never part of a draft that is saved. Since API 1.21.
   */
  additions?: CharacterEntry[];
}
/**
 * What the player chose. The key in CharacterDraft.choices is <entry id>#<choice id>. An option or entry that is picked several times stands in options or entries once per pick, since API 1.61.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "ChoiceSelection".
 */
export interface ChoiceSelection {
  options?: Slug[];
  entries?: EntryId[];
  assign?: {
    [k: string]: number;
  };
  rolls?: number[];
  /**
   * Points spent per target. The value reached is in CharacterDraft.values.
   */
  spend?: {
    [k: string]: number;
  };
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "CharacterEntry".
 */
export interface CharacterEntry {
  id: EntryId;
  as?: Slug;
  rating?: number;
  quantity?: number;
  slot?: Slug;
  /**
   * Only on a purchase of a shop (as is purchased): bought in bundles of this size, quantity counts the pieces. Since API 1.48.
   */
  bundle?: number;
  /**
   * Which pick of the same entry in one choice this is, left out for the first one. Since API 1.61.
   */
  pick?: number;
  children?: CharacterEntry[];
}
/**
 * What changes while playing. Kept apart from the choices, so it stays editable while they are locked.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "CharacterPlay".
 */
export interface CharacterPlay {
  /**
   * Amount used per resource. Hit points are stored as damage taken.
   */
  used?: {
    [k: string]: number;
  };
  /**
   * Values tracked while playing, such as experience or <resource>.temp.
   */
  values?: {
    [k: string]: number;
  };
  /**
   * Level per condition entry, 1 for a condition without levels.
   */
  conditions?: {
    [k: string]: number;
  };
  /**
   * Replaces a derived value, or the maximum of a resource with <resource>.max.
   */
  overrides?: {
    [k: string]: number;
  };
  inventory?: Inventory;
  /**
   * The order of the player: ids of the inventory, the first is on top. Ids that are not carried are ignored, items not named follow. Since API 1.36.
   */
  inventoryOrder?: string[];
  /**
   * Markdown.
   */
  notes?: string;
  /**
   * Work on items that is running, by an id that is unique within the character. Since API 1.52.
   */
  crafting?: {
    [k: string]: CraftingWork;
  };
  holding?: HoldingState;
  /**
   * Further notes, one Markdown text per group, bound on the sheet as notes.<id>. Since API 1.34.
   */
  noteGroups?: {
    [k: string]: string;
  };
}
/**
 * What a character carries, by an id that is unique within the character. Missing play values mean the starting equipment.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "Inventory".
 */
export interface Inventory {
  [k: string]: InventoryItem;
}
/**
 * Work on one item, a snapshot of its recipe: it goes on by its own terms when the rules answer differently later. Since API 1.52.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "CraftingWork".
 */
export interface CraftingWork {
  entry: EntryId;
  quantity?: number;
  cost: CraftingPrice;
  days: number;
  /**
   * Days of one person that are done.
   */
  done: number;
  helpers?: number;
  /**
   * @minItems 1
   * @maxItems 20
   */
  pace?: number[];
}
/**
 * Coins of one currency of the crafting or the holding. Since API 1.52.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "CraftingPrice".
 */
export interface CraftingPrice {
  amount: number;
  currency: ValueKey;
}
/**
 * The holding of a character while playing. Running works are snapshots of their terms. Since API 1.56.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "HoldingState".
 */
export interface HoldingState {
  /**
   * The number of the last turn the game master called.
   */
  called?: number;
  /**
   * By an id that is unique within the holding.
   */
  facilities?: {
    [k: string]: HeldFacility;
  };
  /**
   * The turns that were taken, by their number.
   */
  turns?: {
    [k: string]: HoldingTurn;
  };
  /**
   * The characters whose holdings this one wants to be connected with, by the id the app gives them. Connected are two that name each other.
   */
  partners?: {
    [k: string]: true;
  };
}
/**
 * A facility of a holding. It is not usable yet while the work on its own size runs. Since API 1.56.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "HeldFacility".
 */
export interface HeldFacility {
  entry: EntryId;
  size: HeldSize;
  /**
   * The work on a size that is not finished.
   */
  build?: {
    size: HeldSize;
    days: number;
    done: number;
  };
  /**
   * The order that is running.
   */
  order?: {
    id: Slug;
    name: LocalizedText;
    days: number;
    done: number;
    /**
     * @maxItems 20
     */
    yields?: HoldingYield[];
  };
}
/**
 * A size with the name it had when it was built. Since API 1.56.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "HeldSize".
 */
export interface HeldSize {
  id: Slug;
  name: LocalizedText;
}
/**
 * What happened in one turn. Since API 1.56.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "HoldingTurn".
 */
export interface HoldingTurn {
  days: number;
  /**
   * @maxItems 200
   */
  orders?: TurnOrder[];
  /**
   * The facilities that were finished.
   *
   * @maxItems 200
   */
  built?: {
    entry: EntryId;
    size: HeldSize;
  }[];
  event?: {
    table: EntryId;
    /**
     * @maxItems 100
     */
    results: TurnResult[];
  };
}
/**
 * An order in one turn. Without results it is not done yet. Since API 1.56.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "TurnOrder".
 */
export interface TurnOrder {
  facility: string;
  entry: EntryId;
  name: LocalizedText;
  /**
   * Days that are left after the turn.
   */
  left: number;
  cost?: CraftingPrice1;
  /**
   * @maxItems 20
   */
  results?: TurnResult[];
}
/**
 * Coins of one currency of the crafting or the holding. Since API 1.52.
 */
export interface CraftingPrice1 {
  amount: number;
  currency: ValueKey;
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "DerivedStats".
 */
export interface DerivedStats {
  values: {
    [k: string]: number;
  };
  resources?: {
    [k: string]: {
      max: number;
      /**
       * The rest that gives the resource back, such as short-rest.
       */
      recharge?: string;
      /**
       * The rests that give uses back, each with its amount. Never together with recharge, which is the short form of one entry with all. A rest that matches several entries gives the greatest amount. Since API 1.29.
       *
       * @minItems 1
       */
      recharges?: ResourceRecharge[];
      note?: Explanation1;
    };
  };
  /**
   * Values that are words, such as the size, for every language. They must not depend on the locale of the host, because the stats are stored once.
   */
  texts?: {
    [k: string]: LocalizedText;
  };
  tags?: Slug[];
  /**
   * Entries the character has, so that the host can list them without the rules.
   */
  entries?: {
    id: EntryId;
    roles?: string[];
    level?: number;
    /**
     * Id of a group of the stats. An unknown one counts as none. Since API 1.28.
     */
    group?: string;
    note?: Explanation2;
  }[];
  /**
   * Groups of the entries, in the order of display. Since API 1.28.
   */
  groups?: StatsGroup[];
  inventory?: Inventory;
  /**
   * What the character can do, shown by the widget actions and the print part actions. Since API 1.23.
   *
   * @maxItems 100
   */
  actions?: SheetAction[];
}
/**
 * What one kind of rest gives back of a resource. Since API 1.29.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "ResourceRecharge".
 */
export interface ResourceRecharge {
  /**
   * A recharge of sheet.rests, such as short-rest.
   */
  rest: string;
  /**
   * Uses that come back, never more than were used.
   */
  amount: number | 'all';
}
/**
 * A short explanation per locale. English is required.
 */
export interface Explanation1 {
  [k: string]: string;
}
/**
 * A short explanation per locale. English is required.
 */
export interface Explanation2 {
  [k: string]: string;
}
/**
 * A group of entries with its heading. Since API 1.28.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "StatsGroup".
 */
export interface StatsGroup {
  id: Slug;
  label: ShortText;
  /**
   * Keys of resources in resources whose uses stand at the heading of the group, in this order. Only a field with table shows them. An unknown key is ignored. Since API 1.33.
   */
  resources?: ValueKey[];
}
/**
 * Something the character can do. It refers to rolls and resources and never repeats them. Without properties, the notes of its rolls are shown. Since API 1.23. range, such as 5 ft. or 20/60 ft., since API 1.27.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "SheetAction".
 */
export interface SheetAction {
  /**
   * Unique within the character.
   */
  id: string;
  label: ShortText;
  /**
   * Id of an action group of the sheet. Without one, or with an unknown one, the action is under Other.
   */
  group?: string;
  properties?: ShortText;
  description?: Explanation;
  /**
   * Ids of rolls of describeRolls. An unknown id is ignored.
   *
   * @maxItems 20
   */
  rolls?: string[];
  /**
   * Key of a numeric value of a character, such as an attribute or a resource.
   */
  resource?: string;
  /**
   * Id of an entry: <system id>:<entry type>:<slug>.
   */
  entry?: string;
  /**
   * Everybody can do it at any time. Since API 1.27.
   */
  general?: boolean;
  range?: ShortText;
  /**
   * Named marks of the action, each explained by an entry or a text. At most 20 since API 1.64, 5 before. Since API 1.27.
   *
   * @maxItems 20
   */
  marks?: ActionMark[];
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "RollRequest".
 */
export interface RollRequest {
  roll: Roll;
  character?: CharacterDraft;
  target?: {
    [k: string]: number;
  };
  options?: {
    [k: string]: string | number | boolean;
  };
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "RollResult".
 */
export interface RollResult {
  type: 'attack' | 'save' | 'check' | 'damage' | 'duality' | 'roll-under' | 'pool';
  total: number | null;
  dice: RolledDie[];
  outcome: RollOutcome | null;
  successes?: number;
  tags?: Slug[];
  details?: {
    [k: string]: string | number | boolean;
  };
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "RolledDie".
 */
export interface RolledDie {
  sides: number;
  value: number;
  kept: boolean;
  tag?: Slug;
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "ChoiceIssue".
 */
export interface ChoiceIssue {
  /**
   * <entry id>#<choice id>
   */
  choice: string;
  code: Slug;
  params?: {
    [k: string]: string | number | boolean;
  };
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "AdvanceRequest".
 */
export interface AdvanceRequest {
  character: CharacterDraft;
  /**
   * A value key or an entry id.
   */
  target: string;
  to: number;
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "MigrateRequest".
 */
export interface MigrateRequest {
  character: CharacterDraft;
  fromVersion: SemanticVersion;
}
/**
 * Compendium entries shipped apart from a plugin: pack.json next to an images folder.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "ContentPack".
 */
export interface ContentPack {
  manifest: ContentPackManifest;
  entries: Entry[];
  books?: BookContent[];
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "ContentPackManifest".
 */
export interface ContentPackManifest {
  /**
   * Id of the content pack, such as dnd-2024-core.
   */
  id: string;
  /**
   * The rule system id all entries belong to.
   */
  system: string;
  version: SemanticVersion;
  schemaVersion: 1;
  name?: LocalizedText;
  originalLanguage: Locale;
  languages: Locale[];
  /**
   * @minItems 1
   */
  sources: ContentSource[];
  /**
   * Labels for values the plugin of the system does not name. A facet the plugin does not declare at all counts for the entries of this pack.
   *
   * @maxItems 100
   */
  facets?: FacetDefinition[];
  /**
   * Names for values and uses that the plugin does not name, such as a resource only this pack knows. The name of the plugin wins. Since API 1.58.
   */
  values?: {
    [k: string]: PackValueDefinition;
  };
}
/**
 * A source of compendium text: the SRD (open) or a book (must be unlocked).
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "ContentSource".
 */
export interface ContentSource {
  /**
   * The exact source, such as phb-2024 or srd-5-2-1.
   */
  id: string;
  kind: 'srd' | 'book';
  name: LocalizedText;
  /**
   * An SPDX license expression or 'proprietary'.
   */
  license: string;
  attribution?: string;
  /**
   * When the book was published, as YYYY-MM or YYYY-MM-DD. When two books define an entry differently, the newest wins. Without a date a book counts as the oldest.
   */
  published?: string;
  /**
   * The cover picture of the source, a file in the images folder, best portrait 3:4. Only who may read the source sees it. Since API 1.47.
   */
  cover?: string;
}
/**
 * The name a content pack gives a value. Limits, default and entry stay with the plugin. Since API 1.58.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "PackValueDefinition".
 */
export interface PackValueDefinition {
  label: LocalizedText;
}
/**
 * The readable text of one source, in reading order.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "BookContent".
 */
export interface BookContent {
  /**
   * Id of a source declared in the content pack manifest.
   */
  source: string;
  /**
   * @minItems 1
   */
  chapters: BookChapter[];
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "BookChapter".
 */
export interface BookChapter {
  id: Slug;
  title: LocalizedText;
  /**
   * @minItems 1
   */
  sections: BookSection[];
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "BookSection".
 */
export interface BookSection {
  id: Slug;
  title: LocalizedText;
  text: BookText;
  page?: number;
  /**
   * Languages the section has no text in on purpose. Its text falls back to the original language.
   */
  untranslated?: Locale[];
}
/**
 * Markdown of a book section per locale: GFM without HTML. Images are images/<file>, links to entries entry:<id>, links to sections of the same book section:<chapter>/<section>, with #<heading> to a heading of it, the GitHub slug of its text in that locale. Since API 1.59.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "BookText".
 */
export interface BookText {
  [k: string]: string;
}
/**
 * Rolls to describe as resolved expressions without rolling: the given rolls of an entry, or without rolls the character's own rolls.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "RollDescriptionRequest".
 */
export interface RollDescriptionRequest {
  character?: CharacterDraft;
  rolls?: Roll[];
  options?: {
    [k: string]: string | number | boolean;
  };
}
/**
 * A roll as a resolved expression, such as 1d20+7 or DC 15 DEX.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "RollDescription".
 */
export interface RollDescription {
  id: string;
  type: 'attack' | 'save' | 'check' | 'damage' | 'duality' | 'roll-under' | 'pool';
  /**
   * Id of an entry: <system id>:<entry type>:<slug>.
   */
  entry?: string;
  label?: string;
  /**
   * Dice and modifier, such as 1d20+7 or 2d6+3.
   */
  dice?: string;
  modifier?: number;
  difficulty?: number;
  /**
   * The localized stat, such as DEX.
   */
  stat?: string;
  /**
   * How much of the proficiency bonus the roll contains.
   */
  proficiency?: 'none' | 'half' | 'proficient' | 'expertise';
  /**
   * Localized remarks, such as weapon properties.
   */
  notes?: string;
  /**
   * The localized damage type.
   */
  damageType?: string;
  onSuccess?: 'none' | 'half';
  /**
   * The expression as the user reads it.
   */
  text: string;
  damage?: RollDescription[];
  /**
   * In damage: replaces the first damage instead of adding to it. Since API 1.27.
   */
  alternative?: boolean;
  circumstance?: RollCircumstance;
}
/**
 * Why a roll is not made as usual, in the words of the rule system.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "RollCircumstance".
 */
export interface RollCircumstance {
  tone: 'favorable' | 'unfavorable' | 'impossible';
  /**
   * The localized name of the circumstance.
   */
  label: string;
  /**
   * The localized short form for where there is little space, such as on paper.
   */
  short: string;
  /**
   * The localized reason.
   */
  reason: string;
}
/**
 * A party and its opponents. The host passes the data of each opponent's entry.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "DifficultyRequest".
 */
export interface DifficultyRequest {
  /**
   * @minItems 1
   */
  party: {
    level: number;
  }[];
  opponents: {
    entry?: EntryId;
    data?: SystemData;
    quantity?: number;
  }[];
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "DifficultyResult".
 */
export interface DifficultyResult {
  rating: Slug;
  value: number;
  thresholds?: {
    [k: string]: number;
  };
  details?: {
    [k: string]: string | number | boolean;
  };
}
/**
 * A step of a workflow and the character as entered so far.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "StepRequest".
 */
export interface StepRequest {
  workflow: Slug;
  step: Slug;
  character: CharacterDraft;
  /**
   * Every rule option the pack declares, set by the campaign or its default. Since API 1.21.
   */
  ruleOptions?: {
    [k: string]: boolean;
  };
  kept?: KeptChoices;
  offered?: OfferedEntries;
}
/**
 * What the character had when the open workflow began. Not in the first workflow of a creation. Since API 1.21.
 */
export interface KeptChoices {
  choices: {
    [k: string]: ChoiceSelection;
  };
  entries: EntryId[];
}
/**
 * The ids of the entries that each pick with from offers, sorted, without those of closed books, by the key of the choice. Only for a plugin whose manifest sets offeredEntries. Since API 1.55.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "OfferedEntries".
 */
export interface OfferedEntries {
  [k: string]: EntryId[];
}
/**
 * What a step offers. Without entries or choices the host offers what the workflow and the entries declare.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "StepOptions".
 */
export interface StepOptions {
  entries?: EntryId[];
  choices?: StepChoice[];
  /**
   * Entries the character receives in this step without choosing.
   */
  gains?: EntryId[];
  /**
   * What depends on the character, per choice shown in the step. offer is the entry list of select-entry and equipment.
   */
  states?: {
    [k: string]: ChoiceState;
  };
  offer?: ChoiceState;
  shop?: Shop;
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "StepChoice".
 */
export interface StepChoice {
  key: ChoiceKey;
  choice: Choice;
}
/**
 * What a choice says about this character. The plugin localizes every text.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "ChoiceState".
 */
export interface ChoiceState {
  /**
   * Explanation of the choice. Replaces the static one.
   */
  description?: string;
  /**
   * Keyed by option id, entry id or value key.
   */
  options?: {
    [k: string]: OptionState;
  };
  limits?: OptionLimit[];
  suggestion?: ChoiceSuggestion;
  /**
   * What the character already has from another source. It does not count for the choice.
   */
  owned?: OwnedOption[];
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "OptionState".
 */
export interface OptionState {
  /**
   * The app marks the option as important, with the name of suggestion.from. Since API 1.42.
   */
  recommended?: boolean;
  /**
   * The option can be picked several times in this choice, as often as count and limits allow. Each pick has its own choices. Since API 1.61.
   */
  repeatable?: boolean;
  /**
   * Keys of the choices that the plugin makes up for the first pick of this option here. Those of a further pick end with its number, such as @2. With them the answers stay with their pick when another one goes, and leave with it. Since API 1.61.
   */
  choices?: ChoiceKey[];
  description?: string;
  group?: OptionGroup;
  /**
   * Asked before the option is chosen.
   */
  confirm?: {
    title: string;
    description?: string;
  };
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "OptionGroup".
 */
export interface OptionGroup {
  order: number;
  label: string;
}
/**
 * At most max of these options may be picked. The server refuses to finish beyond it.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "OptionLimit".
 */
export interface OptionLimit {
  options: string[];
  max: number;
  /**
   * A whole sentence, shown with a locked option and as the message of the server.
   */
  reason: string;
  /**
   * The limit is not broken by picks a finished character already had. Since API 1.21.
   */
  sparesKept?: boolean;
}
/**
 * A selection the player can take over with one button and change afterwards. Since API 1.42.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "ChoiceSuggestion".
 */
export interface ChoiceSuggestion {
  selection: ChoiceSelection;
  /**
   * Id of an entry: <system id>:<entry type>:<slug>.
   */
  from?: string;
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "OwnedOption".
 */
export interface OwnedOption {
  id: string;
  label: string;
  /**
   * Where the character has it from.
   */
  origin: string;
  description?: string;
  /**
   * The option with this id can be chosen again. Without it an offered option with this id is locked. Since API 1.38.
   */
  repeatable?: boolean;
}
/**
 * What the player can buy with the money of the character. A purchase is an entry of the character with as purchased. Read only in a step of kind equipment, at most one step of a workflow has one. Since API 1.48.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "Shop".
 */
export interface Shop {
  entries: EntryFilter;
  /**
   * Path into the data of the entry, such as components.material.
   */
  price: string;
  bundles?: ShopBundles;
  /**
   * The coins, change is given in these. The smallest has the value 1 and every value divides the next larger one.
   *
   * @minItems 1
   * @maxItems 20
   */
  currencies: ShopCurrency[];
  /**
   * The coins the character has to spend. The plugin adds up what the character gained.
   *
   * @maxItems 100
   */
  budget: ShopBudget[];
}
/**
 * Offers of an entry that sells in bundles: a list of objects in its data. Since API 1.48.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "ShopBundles".
 */
export interface ShopBundles {
  /**
   * Path into the data of the entry, such as components.material.
   */
  path: string;
  /**
   * Key in an object of the list: the number of pieces in the bundle.
   */
  count: string;
  /**
   * Key in an object of the list: the price of one bundle.
   */
  price: string;
  /**
   * Key in an object of the list: a LocalizedText that tells the bundles of one entry apart.
   */
  label?: string;
}
/**
 * A coin of a shop. Since API 1.48.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "ShopCurrency".
 */
export interface ShopCurrency {
  /**
   * The currency as prices name it.
   */
  key: string;
  label: LocalizedText;
  /**
   * Worth in the smallest unit.
   */
  value: number;
}
/**
 * Coins of one currency that the character has to spend. Since API 1.48.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "ShopBudget".
 */
export interface ShopBudget {
  currency: string;
  amount: number;
}
/**
 * Why a step is not complete. The plugin localizes the message.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "StepIssue".
 */
export interface StepIssue {
  code: Slug;
  message: string;
  choice?: ChoiceKey;
  value?: ValueKey;
}
/**
 * A compendium entry to read as stat block data. The host passes the description in the language of the user.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "StatblockReadRequest".
 */
export interface StatblockReadRequest {
  name: string;
  description?: string;
  data?: SystemData;
  /**
   * What the game master picked, by choice id, the picks in options. Left out while nothing is picked. Only picks that statblockChoices offers. Since API 1.46.
   */
  choices?: {
    [k: string]: ChoiceSelection;
  };
}
/**
 * A decision the game master makes for the stat block of a compendium entry. Since API 1.46.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "StatblockChoice".
 */
export interface StatblockChoice {
  id: Slug;
  type: 'pick';
  label: LocalizedText;
  description?: LocalizedText;
  count: number;
  /**
   * @minItems 1
   * @maxItems 100
   */
  options: StatblockChoiceOption[];
}
/**
 * One thing to pick for a stat block. Since API 1.46.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "StatblockChoiceOption".
 */
export interface StatblockChoiceOption {
  id: Slug;
  label: LocalizedText;
  description?: LocalizedText;
}
/**
 * The values of a stat block by field id.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "StatblockData".
 */
export interface StatblockData {
  [k: string]: string | number | StatblockMarks | StatblockRows | StatblockScores;
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "StatblockRow".
 */
export interface StatblockRow {
  id: StatblockOptionId;
  bonus: number;
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "StatblockScores".
 */
export interface StatblockScores {
  [k: string]: {
    score: number;
  };
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "StatblockDescribeRequest".
 */
export interface StatblockDescribeRequest {
  data: StatblockData;
}
/**
 * A stat block ready to show. The plugin localizes every text.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "StatblockView".
 */
export interface StatblockView {
  subtitle?: string;
  /**
   * One line for lists, such as CR 1/2 · 100 XP.
   */
  summary: string;
  facts: StatblockFact[];
  scores: StatblockScore[];
  sections: StatblockSection[];
  /**
   * Derived values, such as xp and proficiencyBonus.
   */
  values: {
    [k: string]: number;
  };
  /**
   * Suggested bonus per option of a rows field, by field id.
   */
  suggestions?: {
    [k: string]: {
      [k: string]: StatblockSuggestion;
    };
  };
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "StatblockFact".
 */
export interface StatblockFact {
  label: string;
  value: string;
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "StatblockScore".
 */
export interface StatblockScore {
  id: StatblockOptionId;
  label: string;
  score: number;
  modifier?: number;
  save?: number;
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "StatblockSection".
 */
export interface StatblockSection {
  id: StatblockFieldId;
  /**
   * Heading, left out when the text needs none.
   */
  label?: string;
  /**
   * Markdown.
   */
  text: string;
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "StatblockSuggestion".
 */
export interface StatblockSuggestion {
  proficient: number;
  expert?: number;
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "MigrateStatblockRequest".
 */
export interface MigrateStatblockRequest {
  data: StatblockData;
  fromVersion: SemanticVersion;
}
/**
 * What a finished character had chosen when the open workflow began.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "KeptChoices".
 */
export interface KeptChoices1 {
  choices: {
    [k: string]: ChoiceSelection;
  };
  entries: EntryId[];
}
/**
 * The entries a player can choose from.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "OptionDescriptionRequest".
 */
export interface OptionDescriptionRequest {
  entries: EntryId[];
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "OptionFact".
 */
export interface OptionFact {
  label: string;
  text: string;
}
/**
 * What a player sees of an entry before choosing it. The plugin localizes every text.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "OptionDescription".
 */
export interface OptionDescription {
  subtitle?: string;
  group?: OptionGroup1;
  /**
   * @minItems 1
   */
  facts?: OptionFact[];
  /**
   * Entries the option brings right away, to read before choosing.
   *
   * @minItems 1
   */
  features?: EntryId[];
}
/**
 * Heading the option is listed under, such as a spell level.
 */
export interface OptionGroup1 {
  order: number;
  label: string;
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "OptionDescriptions".
 */
export interface OptionDescriptions {
  [k: string]: OptionDescription;
}
/**
 * The entries the app wants to know about for one character. Since API 1.52.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "CraftingRequest".
 */
export interface CraftingRequest {
  character: CharacterDraft;
  /**
   * @minItems 1
   * @maxItems 100
   */
  entries: EntryId[];
}
/**
 * How the character makes the asked entries. An entry that is missing cannot be crafted. Since API 1.52.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "CraftingRecipes".
 */
export interface CraftingRecipes {
  [k: string]: CraftingRecipe;
}
/**
 * What it takes to make one entry. Since API 1.52.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "CraftingRecipe".
 */
export interface CraftingRecipe {
  /**
   * What the character needs, each met or not. The plugin localizes every text.
   *
   * @maxItems 50
   */
  requirements?: CraftingRequirement[];
  cost: CraftingPrice;
  /**
   * How long one person alone takes.
   */
  days: number;
  helpers?: CraftingHelpers;
  /**
   * Pieces the work gives, 1 without it.
   */
  quantity?: number;
  /**
   * The plugin localizes it.
   */
  note?: string;
}
/**
 * One thing a recipe asks for. Since API 1.52.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "CraftingRequirement".
 */
export interface CraftingRequirement {
  text: string;
  met: boolean;
}
/**
 * How others shorten the work. Since API 1.52.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "CraftingHelpers".
 */
export interface CraftingHelpers {
  /**
   * pace[n-1] is what one entered day counts with n helpers, in days of one person. Its length is the most helpers.
   *
   * @minItems 1
   * @maxItems 20
   */
  pace: number[];
  /**
   * Who can help. The plugin localizes it.
   */
  note?: string;
}
/**
 * Asks what the holding of a character may have. Since API 1.56.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "HoldingRequest".
 */
export interface HoldingRequest {
  character: CharacterDraft;
  /**
   * The facilities the character may use and those the holding has.
   *
   * @maxItems 1000
   */
  facilities: EntryId[];
  /**
   * The entries of holding.rules the character may use.
   *
   * @maxItems 1000
   */
  rules: EntryId[];
}
/**
 * Without a holding the character may not have one. Since API 1.56.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "HoldingAnswer".
 */
export interface HoldingAnswer {
  holding?: HoldingTerms;
}
/**
 * What the holding of one character may have. Since API 1.56.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "HoldingTerms".
 */
export interface HoldingTerms {
  /**
   * The days that pass with one turn.
   */
  turnDays: number;
  /**
   * How many facilities the holding may have, per group of facilities.
   *
   * @maxItems 20
   */
  limits?: HoldingLimit[];
  /**
   * A facility that is missing cannot be built and takes no orders.
   */
  facilities: {
    [k: string]: FacilityTerms;
  };
  /**
   * Entries with a random table that gives the events of a turn.
   *
   * @maxItems 20
   */
  events?: EntryId[];
  /**
   * The plugin localizes it.
   */
  note?: string;
}
/**
 * The most facilities of one group. Since API 1.56.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "HoldingLimit".
 */
export interface HoldingLimit {
  id: Slug;
  /**
   * The plugin localizes it.
   */
  label: string;
  max: number;
}
/**
 * What one facility needs, costs and does. Since API 1.56.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "FacilityTerms".
 */
export interface FacilityTerms {
  /**
   * The id of the limit it counts for.
   */
  limit?: string;
  /**
   * How often the holding may have it, 1 without it.
   */
  copies?: number;
  /**
   * What the character needs, each met or not. The plugin localizes every text.
   *
   * @maxItems 50
   */
  requirements?: CraftingRequirement[];
  /**
   * From the smallest to the largest.
   *
   * @minItems 1
   * @maxItems 20
   */
  sizes: FacilitySize[];
  /**
   * @maxItems 50
   */
  orders?: FacilityOrder[];
}
/**
 * One size of a facility and what it takes to build it. Since API 1.56.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "FacilitySize".
 */
export interface FacilitySize {
  id: Slug;
  name: LocalizedText;
  cost: CraftingPrice;
  days: HoldingDays;
  /**
   * What it takes to get here from the size before. Without it the facility cannot be enlarged to this size.
   */
  enlarge?: {
    cost: CraftingPrice;
    days: HoldingDays;
  };
}
/**
 * Something a facility does when it is told to. Since API 1.56.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "FacilityOrder".
 */
export interface FacilityOrder {
  id: Slug;
  name: LocalizedText;
  /**
   * The plugin localizes it.
   */
  description?: string;
  /**
   * How long it takes. It is done with the turn that reaches these days.
   */
  days: number;
  cost?: CraftingPrice;
  /**
   * What it gives when it is done.
   *
   * @maxItems 20
   */
  yields?: HoldingYield[];
  /**
   * What it needs, each met or not. The plugin localizes every text.
   *
   * @maxItems 50
   */
  requirements?: CraftingRequirement[];
  /**
   * The sizes that can do it, every size without it.
   *
   * @minItems 1
   * @maxItems 20
   */
  sizes?: Slug[];
}
/**
 * Asks on which terms one character gets entries of an addition kind with terms. Since API 1.65.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "AdditionTermsRequest".
 */
export interface AdditionTermsRequest {
  character: CharacterDraft1;
  /**
   * Id of an addition kind with terms.
   */
  kind: string;
  /**
   * Entries of the kind that the character does not have. Empty asks only whether the kind is offered.
   *
   * @maxItems 100
   */
  entries: EntryId[];
}
/**
 * With additions and play. play.inventory is the known inventory, the calculated one while the player has none.
 */
export interface CharacterDraft1 {
  systemId: Slug;
  level?: number;
  /**
   * The level the character is created up to, from the first draft on and kept for good. Only for a plugin with maxStartLevel, and only above 1. Since API 1.57.
   */
  startLevel?: number;
  values: {
    [k: string]: number;
  };
  choices: {
    [k: string]: ChoiceSelection;
  };
  entries: CharacterEntry[];
  data?: SystemData;
  play?: CharacterPlay;
  /**
   * Entries given to the finished character outside its choices, only id and as. Never part of a draft that is saved. Since API 1.21.
   */
  additions?: CharacterEntry[];
}
/**
 * Whether the kind is offered to the character and on which terms the asked entries are open. Since API 1.65.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "AdditionTerms".
 */
export interface AdditionTerms {
  /**
   * False hides the kind from this character, and the server refuses it.
   */
  offered: boolean;
  /**
   * Terms by asked entry. An asked entry that is missing is not offered.
   */
  entries?: {
    [k: string]: AdditionEntryTerms;
  };
}
/**
 * One way to get an entry, with what it takes. Without a roll or when the roll succeeds the cost is paid and the item used up. Since API 1.65.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "AdditionWay".
 */
export interface AdditionWay {
  /**
   * Unique within the entry, sent back on confirm.
   */
  id: string;
  /**
   * Localized by the plugin.
   */
  label: string;
  cost?: CraftingPrice2;
  /**
   * How long it takes, only shown.
   */
  days?: number;
  /**
   * Id in play.inventory of the item that is used up. One piece of it is removed.
   */
  consumes?: string;
  roll?: AdditionRoll;
}
/**
 * Coins of one currency of the crafting or the holding. Since API 1.52.
 */
export interface CraftingPrice2 {
  amount: number;
  currency: ValueKey;
}
/**
 * A roll the player makes before the entry is added. Since API 1.65.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "AdditionRoll".
 */
export interface AdditionRoll {
  /**
   * Localized by the plugin.
   */
  label: string;
  /**
   * The roll succeeds when its total is at least this.
   */
  target: number;
  /**
   * What is still taken when the roll fails. The entry is never added then.
   */
  loses: ('cost' | 'item')[];
}
/**
 * Asks what a hazard is for one party. Only for the entry types of hazards in the pack. Since API 1.60.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "HazardRequest".
 */
export interface HazardRequest {
  entry: EntryId;
  name: string;
  type: Slug;
  /**
   * In the language of the reader, or in the original language when it is not translated.
   */
  description?: string;
  data?: SystemData;
  rolls?: Roll[];
  /**
   * The characters who face the hazard. The plugin decides how their levels combine.
   *
   * @maxItems 200
   */
  party: {
    level: number;
  }[];
  /**
   * What the game master chose, the min of one of the levels of the answer. Left out while nothing is chosen.
   */
  level?: number;
}
/**
 * What differs from the entry for the level that counts. A part that is left out stays as the entry has it. Since API 1.60.
 *
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "HazardAnswer".
 */
export interface HazardAnswer {
  data?: SystemData1;
  /**
   * In place of the rolls of the entry.
   */
  rolls?: Roll[];
  /**
   * In place of the description, in the language of the reader.
   */
  description?: string;
  /**
   * The level that counts now. With levels it is required and lies in one of them.
   */
  level?: number;
  /**
   * The ranges the game master may choose from, ascending and without overlap.
   *
   * @maxItems 20
   */
  levels?: HazardLevelRange[];
}
/**
 * System specific data. The core never reads it, only the plugin script does.
 */
export interface SystemData1 {
  [k: string]: unknown;
}
/**
 * This interface was referenced by `SystemApiV1`'s JSON-Schema
 * via the `definition` "HazardLevelRange".
 */
export interface HazardLevelRange {
  min: number;
  max: number;
}
