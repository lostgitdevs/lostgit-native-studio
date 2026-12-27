import { create } from "zustand";
import { seedBuckets, seedPolicies, seedTables } from "@/data/database";
import type { DatabaseColumn, DatabaseRow, DatabaseTable } from "@/types";
import { uid } from "@/utils/misc";

interface DatabaseState {
  provider: "Supabase" | "Firebase" | "PostgreSQL";
  tables: DatabaseTable[];
  activeTable: string;
  buckets: typeof seedBuckets;
  policies: typeof seedPolicies;
  setProvider: (p: "Supabase" | "Firebase" | "PostgreSQL") => void;
  setActiveTable: (name: string) => void;
  createTable: (name: string, columns: DatabaseColumn[]) => void;
  addColumn: (tableName: string, col: DatabaseColumn) => void;
  insertRow: (tableName: string, row: DatabaseRow) => void;
  updateRow: (tableName: string, rowIndex: number, row: DatabaseRow) => void;
  deleteRow: (tableName: string, rowIndex: number) => void;
}

export const useDatabaseStore = create<DatabaseState>((set) => ({
  provider: "Supabase",
  tables: structuredClone(seedTables),
  activeTable: "users",
  buckets: seedBuckets,
  policies: seedPolicies,
  setProvider: (provider) => set({ provider }),
  setActiveTable: (activeTable) => set({ activeTable }),
  createTable: (name, columns) =>
    set((s) => ({
      tables: [
        ...s.tables,
        {
          name,
          columns: [{ name: "id", type: "uuid", primary: true }, ...columns],
          rows: [],
        },
      ],
      activeTable: name,
    })),
  addColumn: (tableName, col) =>
    set((s) => ({
      tables: s.tables.map((t) =>
        t.name === tableName
          ? {
              ...t,
              columns: [...t.columns, col],
              rows: t.rows.map((r) => ({ ...r, [col.name]: col.type === "bool" ? false : "" })),
            }
          : t,
      ),
    })),
  insertRow: (tableName, row) =>
    set((s) => ({
      tables: s.tables.map((t) =>
        t.name === tableName
          ? { ...t, rows: [{ id: uid("row"), ...row }, ...t.rows] }
          : t,
      ),
    })),
  updateRow: (tableName, rowIndex, row) =>
    set((s) => ({
      tables: s.tables.map((t) =>
        t.name === tableName
          ? { ...t, rows: t.rows.map((r, i) => (i === rowIndex ? row : r)) }
          : t,
      ),
    })),
  deleteRow: (tableName, rowIndex) =>
    set((s) => ({
      tables: s.tables.map((t) =>
        t.name === tableName
          ? { ...t, rows: t.rows.filter((_, i) => i !== rowIndex) }
          : t,
      ),
    })),
}));
