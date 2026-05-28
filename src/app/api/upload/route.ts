import { NextRequest, NextResponse } from "next/server";
import { extractTextFromPdf } from "@/lib/pdf";
import { logger, describeError } from "@/lib/logger";

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    if (file.type !== "application/pdf") {
      return NextResponse.json({ error: "Only PDF files are supported" }, { status: 400 });
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json({ error: "File size exceeds 10 MB limit" }, { status: 400 });
    }

    logger.info("api/upload", "extracting PDF text", {
      fileName: file.name,
      fileSize: file.size,
    });

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const text = await extractTextFromPdf(buffer);

    if (!text.trim()) {
      logger.warn("api/upload", "PDF produced no extractable text", {
        fileName: file.name,
      });
      return NextResponse.json(
        { error: "Could not extract text from PDF. The file may be image-based or protected." },
        { status: 422 }
      );
    }

    logger.info("api/upload", "PDF text extracted", {
      fileName: file.name,
      charCount: text.length,
    });
    return NextResponse.json({ text, charCount: text.length });
  } catch (err) {
    logger.error("api/upload", "PDF processing failed", describeError(err));
    return NextResponse.json({ error: "Failed to process PDF" }, { status: 500 });
  }
}
