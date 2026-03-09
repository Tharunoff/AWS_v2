import { NextResponse } from "next/server";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { v4 as uuidv4 } from "uuid";

// Configure S3 client using the provided AWS credentials
// If not provided in env, it falls back to default credential provider
const s3Client = new S3Client({
    region: process.env.AWS_REGION || "us-east-1",
    credentials:
        process.env.MY_AWS_ACCESS_KEY_ID && process.env.MY_AWS_SECRET_ACCESS_KEY
            ? {
                accessKeyId: process.env.MY_AWS_ACCESS_KEY_ID,
                secretAccessKey: process.env.MY_AWS_SECRET_ACCESS_KEY,
            }
            : undefined,
});

const BUCKET_NAME = process.env.BUCKET_NAME || "floodwatch-uploads";

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { filename, contentType } = body;

        if (!filename || !contentType) {
            return NextResponse.json(
                { error: "Missing filename or contentType" },
                { status: 400 }
            );
        }

        // Generate a unique UUID for this upload
        const uuid = uuidv4();
        // Extract extension from filename (e.g. "video.mp4" -> ".mp4")
        const ext = filename.substring(filename.lastIndexOf("."));

        const mediaKey = `media/${uuid}${ext}`;
        const metadataKey = `metadata/${uuid}.json`;

        // 1. Generate Presigned URL for Media
        const mediaCommand = new PutObjectCommand({
            Bucket: BUCKET_NAME,
            Key: mediaKey,
            ContentType: contentType,
        });
        const mediaUrl = await getSignedUrl(s3Client, mediaCommand, { expiresIn: 300 });

        // 2. Generate Presigned URL for Metadata
        const metadataCommand = new PutObjectCommand({
            Bucket: BUCKET_NAME,
            Key: metadataKey,
            ContentType: "application/json",
        });
        const metadataUrl = await getSignedUrl(s3Client, metadataCommand, { expiresIn: 300 });

        return NextResponse.json({
            mediaUrl,
            metadataUrl,
        });
    } catch (error) {
        console.error("[upload-tokens] Error generating presigned URLs:", error);
        return NextResponse.json(
            { error: "Failed to generate upload URLs" },
            { status: 500 }
        );
    }
}
