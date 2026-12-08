import { useCallback, useEffect, useState } from "react";
import { FileCheck, Upload } from "lucide-react";
import { ErrorState } from "@/components/common/ErrorState";
import { LoadingSpinner } from "@/components/common/LoadingSpinner";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { driverService } from "@/services/driver.service";
import { toast } from "@/store/toastStore";
import type { DriverDocument } from "@/types";
import { handleAppError } from "@/utils/errorHandler";

const REQUIRED_DOCUMENTS = [
  { type: "driving_license", label: "Driving Licence" },
  { type: "vehicle_registration", label: "Vehicle Registration (RC)" },
  { type: "insurance", label: "Vehicle Insurance" },
  { type: "national_id", label: "Government ID" },
];

export function RiderDocumentsPage() {
  const [documents, setDocuments] = useState<DriverDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [uploadingType, setUploadingType] = useState<string | null>(null);

  const loadDocuments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await driverService.getProfile();
      setDocuments(res.data.documents ?? []);
    } catch (err) {
      setError(handleAppError(err, "RiderDocuments").message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDocuments();
  }, [loadDocuments]);

  const handleUpload = async (docType: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingType(docType);
    try {
      await driverService.uploadDocument(docType, file);
      toast.success("Document uploaded", "Submitted for verification.");
      void loadDocuments();
    } catch (err) {
      toast.error("Upload failed", handleAppError(err, "RiderDocuments.upload").message);
    } finally {
      setUploadingType(null);
    }
  };

  if (loading) return <LoadingSpinner label="Loading documents..." />;
  if (error) return <ErrorState message={error} onRetry={() => void loadDocuments()} />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Verification Documents</h1>
        <p className="text-sm text-zinc-400">
          Upload clear photos or PDFs of your required driver documents.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {REQUIRED_DOCUMENTS.map((doc) => {
          const uploaded = documents.find((d) => d.document_type === doc.type);
          return (
            <Card key={doc.type}>
              <CardHeader className="flex flex-row items-center justify-between pb-3">
                <CardTitle className="text-base">{doc.label}</CardTitle>
                {uploaded ? (
                  <StatusBadge status={uploaded.status} />
                ) : (
                  <span className="text-xs text-neutral-400">Not uploaded</span>
                )}
              </CardHeader>
              <CardContent className="space-y-3">
                {uploaded?.status === "rejected" && uploaded.rejection_reason && (
                  <p className="rounded-lg bg-red-50 p-2.5 text-xs text-red-700">
                    Rejected: {uploaded.rejection_reason}
                  </p>
                )}

                <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-white/15 bg-white/[0.04] px-4 py-4 text-sm font-medium text-zinc-300 hover:bg-white/[0.08]">
                  {uploadingType === doc.type ? (
                    <span>Uploading...</span>
                  ) : uploaded ? (
                    <>
                      <FileCheck className="h-4 w-4 text-emerald-600" />
                      Replace document
                    </>
                  ) : (
                    <>
                      <Upload className="h-4 w-4" />
                      Upload {doc.label}
                    </>
                  )}
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    className="hidden"
                    disabled={uploadingType === doc.type}
                    onChange={(e) => void handleUpload(doc.type, e)}
                  />
                </label>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
