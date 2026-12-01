import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ChevronRight, CornerLeftUp, Folder } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { fullPathForFolder } from "@/lib/storage/metadataStore";
import { normalizeFolderPath } from "@/lib/files/pathUtils";
import { useFileStore } from "@/stores/fileStore";
import type { TeleFile } from "@/lib/types";

const DIRECTORY_MIMES = new Set(["inode/directory", "application/x-directory"]);

function isFolder(file: TeleFile): boolean {
  return DIRECTORY_MIMES.has(file.mime);
}

function parentOf(path: string): string {
  const idx = path.lastIndexOf("/");
  return idx <= 0 ? "/" : path.slice(0, idx);
}

function isSameOrInside(path: string, ancestor: string): boolean {
  return path === ancestor || path.startsWith(`${ancestor}/`);
}

interface MoveToDialogProps {
  /** Items being moved; the dialog is open while this is non-empty. */
  items: TeleFile[];
  onClose: () => void;
  onConfirm: (targetFolderPath: string) => void;
}

/**
 * Folder navigator used to pick the destination of a move. Folders being
 * moved (and everything inside them) are hidden, so the user cannot pick an
 * invalid destination.
 */
export function MoveToDialog({ items, onClose, onConfirm }: MoveToDialogProps) {
  const { t } = useTranslation("files");
  const files = useFileStore((state) => state.files);
  const [browsePath, setBrowsePath] = useState("/");

  const open = items.length > 0;

  // Start from the current location of the items every time the dialog opens.
  useEffect(() => {
    if (!open) return;
    setBrowsePath(normalizeFolderPath(items[0].folderPath));
  }, [open, items]);

  const movedFolderPaths = useMemo(
    () => items.filter(isFolder).map((f) => fullPathForFolder(f)),
    [items],
  );

  const subfolders = useMemo(() => {
    const seen = new Set<string>();
    const result: { name: string; path: string }[] = [];
    for (const f of files) {
      if (!isFolder(f) || f.trashed || f.archived) continue;
      if (normalizeFolderPath(f.folderPath) !== browsePath) continue;
      const path = fullPathForFolder(f);
      if (seen.has(path)) continue;
      if (movedFolderPaths.some((p) => isSameOrInside(path, p))) continue;
      seen.add(path);
      result.push({ name: f.name, path });
    }
    return result.sort((a, b) => a.name.localeCompare(b.name));
  }, [files, browsePath, movedFolderPaths]);

  const insideMovedFolder = movedFolderPaths.some((p) => isSameOrInside(browsePath, p));
  const alreadyHere = items.every(
    (f) => normalizeFolderPath(f.folderPath) === browsePath,
  );

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="rounded-2xl sm:rounded-3xl max-w-sm sm:max-w-md p-6 bg-white dark:bg-[#0e1015] border border-slate-200/90 dark:border-white/[0.08] shadow-2xl">
        <DialogHeader>
          <DialogTitle className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
            {t("browser.dialogs.move.title", { count: items.length })}
          </DialogTitle>
        </DialogHeader>

        <div className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 truncate">
          <span className="font-semibold">{t("browser.dialogs.move.location")}</span>
          <span className="truncate">{browsePath === "/" ? t("browser.dialogs.move.root") : browsePath}</span>
        </div>

        <div className="max-h-64 overflow-y-auto rounded-xl border border-slate-200 dark:border-white/[0.08] divide-y divide-slate-100 dark:divide-white/[0.05]">
          {browsePath !== "/" && (
            <button
              type="button"
              onClick={() => setBrowsePath(parentOf(browsePath))}
              className="flex w-full items-center gap-3 px-3 py-3 text-sm text-left font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] bg-transparent border-0 cursor-pointer"
            >
              <CornerLeftUp className="h-4 w-4 text-slate-500" />
              <span>{t("browser.dialogs.move.up")}</span>
            </button>
          )}
          {subfolders.map((folder) => (
            <button
              key={folder.path}
              type="button"
              onClick={() => setBrowsePath(folder.path)}
              className="flex w-full items-center gap-3 px-3 py-3 text-sm text-left text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] bg-transparent border-0 cursor-pointer"
            >
              <Folder className="h-4 w-4 text-slate-500 shrink-0" />
              <span className="flex-1 truncate">{folder.name}</span>
              <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
            </button>
          ))}
          {subfolders.length === 0 && (
            <div className="px-3 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
              {t("browser.dialogs.move.noFolders")}
            </div>
          )}
        </div>

        <DialogFooter className="gap-2 justify-end">
          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
            className="rounded-xl h-9.5 px-4 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
          >
            {t("browser.dialogs.cancel")}
          </Button>
          <Button
            type="button"
            disabled={insideMovedFolder || alreadyHere}
            onClick={() => onConfirm(browsePath)}
            className="rounded-xl h-9.5 px-5 bg-[#0b57d0] hover:bg-[#0842a0] dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-semibold shadow-sm cursor-pointer border-0 disabled:opacity-40"
          >
            {t("browser.dialogs.move.submit")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
