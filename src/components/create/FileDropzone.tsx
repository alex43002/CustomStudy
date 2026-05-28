"use client";

import { useCallback, useState } from "react";
import { useDropzone } from "react-dropzone";
import { Upload, FileText, X, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface FileDropzoneProps {
  onTextExtracted: (text: string, fileName: string) => void;
  disabled?: boolean;
}

export function FileDropzone({ onTextExtracted, disabled }: FileDropzoneProps) {
  const [uploading, setUploading] = useState(false);
  const [uploadedFile, setUploadedFile] = useState<{ name: string; chars: number } | null>(null);

  const onDrop = useCallback(
    async (acceptedFiles: File[]) => {
      const file = acceptedFiles[0];
      if (!file) return;

      setUploading(true);
      try {
        const formData = new FormData();
        formData.append("file", file);

        const res = await fetch("/api/upload", { method: "POST", body: formData });
        const data = await res.json() as { text?: string; charCount?: number; error?: string };

        if (!res.ok || !data.text) {
          toast.error(data.error ?? "Failed to extract PDF text");
          return;
        }

        setUploadedFile({ name: file.name, chars: data.charCount ?? data.text.length });
        onTextExtracted(data.text, file.name);
      } catch {
        toast.error("Upload failed. Please try again.");
      } finally {
        setUploading(false);
      }
    },
    [onTextExtracted]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { "application/pdf": [".pdf"] },
    maxFiles: 1,
    disabled: disabled || uploading,
  });

  const clearFile = () => {
    setUploadedFile(null);
    onTextExtracted("", "");
  };

  if (uploadedFile) {
    return (
      <div className="flex items-center gap-3 p-4 rounded-xl glass border border-emerald-500/20 bg-emerald-500/5">
        <FileText className="h-5 w-5 text-emerald-400 flex-shrink-0" />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-foreground truncate">{uploadedFile.name}</p>
          <p className="text-xs text-muted-foreground">{uploadedFile.chars.toLocaleString()} characters extracted</p>
        </div>
        <button
          onClick={clearFile}
          className="text-muted-foreground hover:text-foreground transition-colors"
          aria-label="Remove file"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <div
      {...getRootProps()}
      className={cn(
        "border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all",
        isDragActive
          ? "border-primary/60 bg-primary/5"
          : "border-white/10 hover:border-white/20 hover:bg-white/[0.02]",
        (disabled || uploading) && "opacity-50 cursor-not-allowed"
      )}
    >
      <input {...getInputProps()} />
      {uploading ? (
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 text-primary animate-spin" />
          <p className="text-sm text-muted-foreground">Extracting text from PDF…</p>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-3">
          <Upload className="h-8 w-8 text-muted-foreground" />
          <div>
            <p className="text-sm font-medium text-foreground">
              {isDragActive ? "Drop your PDF here" : "Drop a PDF or click to browse"}
            </p>
            <p className="text-xs text-muted-foreground mt-1">PDF files up to 10 MB</p>
          </div>
        </div>
      )}
    </div>
  );
}
