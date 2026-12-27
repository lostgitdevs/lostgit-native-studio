import { create } from "zustand";
import {
  deleteLocalAsset,
  listLocalAssets,
  type LocalAsset,
  saveLocalAssetFile,
} from "@/lib/storage/db";

interface AssetsState {
  assets: LocalAsset[];
  loaded: boolean;
  loadAssets: () => Promise<void>;
  uploadAsset: (file: File) => Promise<LocalAsset>;
  removeAsset: (id: string) => Promise<void>;
}

export const useAssetsStore = create<AssetsState>((set) => ({
  assets: [],
  loaded: false,
  loadAssets: async () => {
    const assets = await listLocalAssets();
    set({ assets, loaded: true });
  },
  uploadAsset: async (file) => {
    const asset = await saveLocalAssetFile(file);
    set((s) => ({ assets: [asset, ...s.assets] }));
    return asset;
  },
  removeAsset: async (id) => {
    await deleteLocalAsset(id);
    set((s) => ({ assets: s.assets.filter((a) => a.id !== id) }));
  },
}));
