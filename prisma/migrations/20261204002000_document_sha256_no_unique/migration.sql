-- Allow multiple documents to share the same content hash (dedup is not a
-- unique constraint; two applicants can upload the same ID document safely).
DROP INDEX IF EXISTS "Document_sha256_key";
