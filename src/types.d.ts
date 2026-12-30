type NeisEndpoint = "schoolInfo" | "mealServiceDietInfo" | "hisTimetable";

type QueryValue = string | number | null | undefined;
type QueryParams = Record<string, QueryValue>;

interface TileSchool {
  name: string;
  code?: string;
  office?: string;
  officeName?: string;
  foundation?: string;
  kind?: string;
  highSchoolType?: string;
  specialPurpose?: string;
  generalType?: string;
  industrySpecialized?: string;
  location?: string;
}

interface TileUserConfig {
  school?: TileSchool | null;
  grade?: string | number;
  classNum?: string | number;
}

interface ResolvedTileUser {
  school: TileSchool | null;
  grade: string;
  classNum: string;
}

interface NeisConfig {
  apiKey: string;
  apiBase: string;
  schoolName: string;
  officeCode: string;
  schoolCode: string;
  grade: string;
  className: string;
}

interface NeisResult {
  CODE?: string;
  MESSAGE?: string;
}

interface NeisSchoolRow {
  SCHUL_NM: string;
  SD_SCHUL_CODE: string;
  ATPT_OFCDC_SC_CODE: string;
  ATPT_OFCDC_SC_NM?: string;
  FOND_SC_NM?: string;
  SCHUL_KND_SC_NM?: string;
  HS_SC_NM?: string;
  SPCLY_PURPS_HS_ORD_NM?: string;
  HS_GNRL_BUSNS_SC_NM?: string;
  INDST_SPECL_CCCCL_EXST_YN?: string;
  LCTN_SC_NM?: string;
}

interface NeisTimetableRow {
  ALL_TI_YMD?: string;
  TI_YMD?: string;
  PERIO?: string | number;
  ITRT_CNTNT?: string;
  CLRM_NM?: string;
  DDDEP_NM?: string;
}

interface NeisMealRow {
  MLSV_YMD?: string;
  MMEAL_SC_NM?: string;
  DDISH_NM?: string;
}

interface TileMeal {
  type: string;
  menu: string;
  rawMenu: string;
  serviceDate: string;
}

interface PreparedNeisSync {
  user: ResolvedTileUser;
  school: TileSchool;
  timetableRows: NeisTimetableRow[];
  meals: TileMeal[];
  mealDate: string;
  department: string;
  partial: boolean;
  syncScope: string;
  previousSyncScope: string;
}

interface AppliedNeisSync {
  appliedCount: number;
  department: string;
  partial: boolean;
}

interface NeisTimetableTarget {
  period: string;
  dayIndex: number;
}

interface SyncOptions {
  user?: TileUserConfig | null;
  silent?: boolean;
  prepared?: PreparedNeisSync;
  beforeApply?: (
    prepared: PreparedNeisSync
  ) => void | Promise<void>;
}

interface ApplyTimetableOptions {
  preserveExisting?: boolean;
}

interface NeisRequestOptions {
  forceDirect?: boolean;
}

interface ReadRowsOptions extends NeisRequestOptions {
  allowPartial?: boolean;
}

interface TileAppBridge {
  createAccountBackup?: () => {
    version: number;
    createdAt: string;
    summary: { schoolName: string; grade: string; classNum: string };
    values: Record<string, string | null>;
  };
  restoreAccountBackup?: (backup: {
    version: number;
    values: Record<string, unknown>;
  }) => void;
  renderRollingText?: (element: HTMLElement, text: string, key: string) => void;
  setTimetableCell?: (
    cell: HTMLTableCellElement,
    patch: { subject: string; source: "neis"; room: string; teacher: string }
  ) => void;
  refresh?: () => void;
  setMealDate?: (serviceDate: string) => void;
  setMeal?: (type: string, menu: string, rawMenu: string, serviceDate: string) => void;
  setNativeDialogVisible?: (dialog: HTMLDialogElement, visible: boolean) => void;
  setSchoolDetails?: (school: TileSchool) => void;
  setSchoolDepartment?: (department: string) => void;
  notify?: (
    title: string,
    detail?: string,
    options?: { tone?: "error" | "success" }
  ) => void;
}

interface TileNeisBridge {
  searchSchool: (name: string) => Promise<TileSchool[]>;
  getMeal: (user?: TileUserConfig | null) => Promise<TileMeal[]>;
  getTimetable: (user?: TileUserConfig | null) => Promise<NeisTimetableRow[]>;
  prepare: (user?: TileUserConfig | null) => Promise<PreparedNeisSync>;
  apply: (
    prepared: PreparedNeisSync,
    options?: Pick<SyncOptions, "beforeApply">
  ) => Promise<AppliedNeisSync>;
  applyTargets: (
    prepared: PreparedNeisSync,
    targets: NeisTimetableTarget[]
  ) => number;
  sync: (options?: SyncOptions) => Promise<boolean | undefined>;
}

interface Window {
  TILE_NEIS_CONFIG?: Partial<NeisConfig>;
  TILE_AUTH_CONFIG?: {
    supabaseUrl?: string;
    supabasePublishableKey?: string;
  };
  TileApp?: TileAppBridge;
  TileNeis?: TileNeisBridge;
  searchSchool: TileNeisBridge["searchSchool"];
  getMeal: TileNeisBridge["getMeal"];
  getTimetable: TileNeisBridge["getTimetable"];
  syncNeis: TileNeisBridge["sync"];
}

declare const NEIS_KEY: string | undefined;
