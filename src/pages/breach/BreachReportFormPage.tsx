import { useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router";
import { PageHeader } from "@/components/PageHeader";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { Button } from "@/components/ui/button";
import { useApi, useMutation } from "@/hooks/useApi";
import { breachApi } from "@/api/breach-api";
import { downloadReport } from "@/utils/breach-report-generator";
import type { BreachIncident, BreachReport } from "@/types/breach";

function formatDateTime(iso: string | null): string {
  if (!iso) return "-";
  return new Date(iso).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

type ReportType = "CERT_IN" | "DPB" | "INTERNAL";

const REPORT_TYPES: readonly { readonly value: ReportType; readonly label: string; readonly description: string }[] = [
  {
    value: "CERT_IN",
    label: "CERT-In Report",
    description: "Mandatory incident report to CERT-In within 6 hours of detection (CERT-In Directions 2022).",
  },
  {
    value: "DPB",
    label: "Data Protection Board Report",
    description: "Breach notification to the Data Protection Board of India under DPDP Act 2023.",
  },
  {
    value: "INTERNAL",
    label: "Internal Report",
    description: "Internal incident report for KSCB management and audit trail purposes.",
  },
];

export function BreachReportFormPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [reportType, setReportType] = useState<ReportType>("CERT_IN");
  const [reportContent, setReportContent] = useState("");
  const [generated, setGenerated] = useState(false);

  const { data: incident, loading, error } = useApi<BreachIncident>(
    () => breachApi.getBreach(id!),
    [id],
  );

  const { mutate: doGenCertIn, loading: generatingCertIn } = useMutation(
    (_: void) => breachApi.generateCertInReport(id!),
  );

  const { mutate: doGenDpb, loading: generatingDpb } = useMutation(
    (_: void) => breachApi.generateDpbReport(id!),
  );

  const handleGenerate = useCallback(async () => {
    let result;
    if (reportType === "CERT_IN") {
      result = await doGenCertIn(undefined as unknown as void);
    } else if (reportType === "DPB") {
      result = await doGenDpb(undefined as unknown as void);
    } else {
      // Internal report - just mark as generated
      setGenerated(true);
      return;
    }

    if (result?.success) {
      setGenerated(true);
      // Auto-download the report as HTML file
      if (incident) downloadReport(incident, reportType);
    }
  }, [reportType, doGenCertIn, doGenDpb, incident]);

  const populateFromIncident = useCallback(() => {
    if (!incident) return;

    const templateContent = [
      `Report Type: ${reportType}`,
      `Incident Title: ${incident.title}`,
      `Severity: ${incident.severity}`,
      `Status: ${incident.status}`,
      `Detected At: ${formatDateTime(incident.detectedAt)}`,
      `Source Type: ${incident.sourceType}`,
      `Estimated Affected Data Principals: ${incident.estimatedAffectedCount.toLocaleString()}`,
      "",
      "Description:",
      incident.description,
      "",
      "Root Cause Analysis:",
      "[To be filled]",
      "",
      "Remediation Steps Taken:",
      "[To be filled]",
      "",
      "Preventive Measures:",
      "[To be filled]",
    ].join("\n");

    setReportContent(templateContent);
  }, [incident, reportType]);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <LoadingSpinner message="Loading incident data..." />
      </div>
    );
  }

  if (error || !incident) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-center">
        <p className="text-red-700">{error ?? "Breach incident not found."}</p>
        <Button variant="outline" className="mt-4" onClick={() => navigate("/breach")}>
          Back to Dashboard
        </Button>
      </div>
    );
  }

  const isGenerating = generatingCertIn || generatingDpb;
  const selectedTypeInfo = REPORT_TYPES.find((t) => t.value === reportType);

  return (
    <div>
      <PageHeader
        title="Generate Breach Report"
        description={`For incident: ${incident.title}`}
        actions={
          <Button variant="outline" onClick={() => navigate(`/breach/${id}`)}>
            Back to Incident
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Report Type Selector */}
        <div className="lg:col-span-1">
          <div className="rounded-lg border border-black/[0.06] bg-white p-6 shadow-sm">
            <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-foreground/50">
              Report Type
            </h3>
            <div className="space-y-2">
              {REPORT_TYPES.map((type) => (
                <button
                  key={type.value}
                  className={`w-full rounded-lg border p-3 text-left transition-colors ${
                    reportType === type.value
                      ? "border-primary bg-primary/5"
                      : "border-black/[0.06] hover:border-black/[0.08]"
                  }`}
                  onClick={() => {
                    setReportType(type.value);
                    setGenerated(false);
                  }}
                >
                  <span className="text-sm font-medium text-foreground">{type.label}</span>
                  <p className="mt-1 text-xs text-foreground/50">{type.description}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Auto-filled Fields */}
          <div className="mt-4 rounded-lg border border-black/[0.06] bg-white p-6 shadow-sm">
            <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-foreground/50">
              Incident Summary
            </h3>
            <dl className="space-y-2">
              <div>
                <dt className="text-xs text-foreground/50">Title</dt>
                <dd className="text-sm font-medium text-foreground">{incident.title}</dd>
              </div>
              <div>
                <dt className="text-xs text-foreground/50">Severity</dt>
                <dd className="text-sm text-foreground">{incident.severity}</dd>
              </div>
              <div>
                <dt className="text-xs text-foreground/50">Detected</dt>
                <dd className="text-sm text-foreground">{formatDateTime(incident.detectedAt)}</dd>
              </div>
              <div>
                <dt className="text-xs text-foreground/50">Affected Count</dt>
                <dd className="text-sm text-foreground">
                  {incident.estimatedAffectedCount.toLocaleString()}
                </dd>
              </div>
            </dl>
            <Button
              variant="outline"
              size="sm"
              className="mt-4 w-full"
              onClick={populateFromIncident}
            >
              Auto-fill Report Content
            </Button>
          </div>
        </div>

        {/* Report Content */}
        <div className="lg:col-span-2">
          <div className="rounded-lg border border-black/[0.06] bg-white p-6 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-foreground/50">
                {selectedTypeInfo?.label} Content
              </h3>
              {generated && (
                <span className="inline-flex items-center rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-medium text-green-800">
                  Generated
                </span>
              )}
            </div>

            <textarea
              className="min-h-[400px] w-full rounded-md border border-black/[0.08] p-4 font-mono text-sm focus:border-primary/40 focus:outline-none focus:ring-1 focus:ring-primary/20"
              placeholder="Report content will appear here after generation, or you can auto-fill from incident data and edit..."
              value={reportContent}
              onChange={(e) => setReportContent(e.target.value)}
            />

            <div className="mt-4 flex justify-end gap-3">
              <Button
                variant="outline"
                disabled={isGenerating}
                onClick={handleGenerate}
              >
                {isGenerating ? "Generating..." : `Generate ${selectedTypeInfo?.label}`}
              </Button>
              <Button
                className="bg-primary hover:bg-primary/85"
                disabled={!reportContent.trim() || !generated}
              >
                Submit to Authority
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
