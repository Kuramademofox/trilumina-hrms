import React, { useState, useMemo } from 'react';
import {
  FileText,
  Upload,
  Eye,
  Download,
  ShieldCheck,
  Lock,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { api } from '../api/client';
import { useHrms } from '../context/HrmsContext';
import {
  Card,
  SectionHeader,
  Badge,
  Button,
  Modal,
  InputField,
  SelectField,
} from '../components/UI';

const CATEGORIES = [
  'All',
  'Employment & Offer',
  'Policies & Compliance',
  'Tax & Payroll',
  'Identity & KYC',
  'Client NDAs',
];

export default function DocumentVaultModule({ globalSearch = '' }) {
  const {
    documents,
    employees,
    currentUser,
    can,
    notify,
    logAudit,
    refreshData,
    securitySettings,
    theme,
  } = useHrms();

  const isLight = theme === 'light';
  const [cat, setCat] = useState('All');
  const [previewDoc, setPreviewDoc] = useState(null);
  const [uploadOpen, setUploadOpen] = useState(false);

  const [docForm, setDocForm] = useState({
    title: '',
    category: 'Identity & KYC',
    ownerId: currentUser.id,
    accessLevel: 'Confidential',
    expiryDate: '—',
    summary: '',
  });

  const filtered = useMemo(() => {
    const q = globalSearch.toLowerCase().trim();
    return documents.filter((d) => {
      const catOk = cat === 'All' || d.category === cat;
      const roleOk =
        can('vault', 'viewPII') ||
        d.ownerId === 'All Employees' ||
        d.ownerId === currentUser.id;
      const qOk =
        !q ||
        d.title.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q) ||
        d.summary.toLowerCase().includes(q);
      return catOk && roleOk && qOk;
    });
  }, [documents, cat, can, currentUser.id, globalSearch]);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!docForm.title.trim()) return;
    try {
      await api('/api/documents', {
        method: 'POST',
        body: JSON.stringify(docForm),
      });
      await refreshData();
      notify(`Uploaded "${docForm.title}" to encrypted vault`);
      setUploadOpen(false);
      setDocForm({
        title: '',
        category: 'Identity & KYC',
        ownerId: currentUser.id,
        accessLevel: 'Confidential',
        expiryDate: '—',
        summary: '',
      });
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleVerifyDoc = async (docId) => {
    try {
      await api(`/api/documents/${docId}/verify`, { method: 'PATCH' });
      await refreshData();
      notify(`Document ${docId} marked Verified`);
      setPreviewDoc((prev) => (prev && prev.id === docId ? { ...prev, status: 'Verified' } : prev));
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleDownload = (doc) => {
    const content = `TRILUMINA PEOPLEOS — ENCRYPTED DOCUMENT RECORD\nDocument ID: ${doc.id}\nTitle: ${doc.title}\nCategory: ${doc.category}\nAccess Level: ${doc.accessLevel}\nStatus: ${doc.status}\nUploaded By: ${doc.uploadedBy} on ${doc.uploadedAt}\nSummary: ${doc.summary}\n${securitySettings.documentWatermarking ? `\n[WATERMARK: Viewed/Exported by ${currentUser.name} (${currentUser.id})]` : ''}`;
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${doc.id}_${doc.title.replace(/[^a-z0-9]/gi, '_').slice(0, 32)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    logAudit(`Downloaded Document ${doc.id}`, 'Document Vault', 'Sensitive');
    notify(`Downloaded ${doc.id}`);
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow="Encrypted Repository"
        title="Document Vault"
        subtitle="Offer letters, NDAs, company policies, KYC proofs, and Form 16 records with watermark & access controls"
        actions={
          can('vault', 'create') && (
            <Button onClick={() => setUploadOpen(true)}>
              <Upload className="w-4 h-4" /> Upload Document
            </Button>
          )
        }
      />

      {/* Category Filter */}
      <div className="flex flex-wrap gap-2">
        {CATEGORIES.map((c) => (
          <button
            key={c}
            onClick={() => setCat(c)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-all ${
              cat === c
                ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-xs'
                : isLight
                ? 'bg-white border border-slate-200 text-slate-700 hover:bg-indigo-50'
                : 'bg-[#141519] border border-[#25272e] text-slate-400 hover:text-white'
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      {/* Documents Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filtered.map((doc) => {
          const owner = employees.find((e) => e.id === doc.ownerId);
          return (
            <Card key={doc.id} className="p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="w-10 h-10 rounded-xl bg-indigo-500/15 text-indigo-500 flex items-center justify-center shrink-0">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Badge
                      tone={
                        doc.status === 'Verified'
                          ? 'emerald'
                          : doc.status === 'Expiring Soon'
                          ? 'amber'
                          : 'sky'
                      }
                    >
                      {doc.status}
                    </Badge>
                    <Badge tone={doc.accessLevel === 'Restricted' ? 'rose' : 'neutral'}>
                      <Lock className="w-3 h-3" /> {doc.accessLevel}
                    </Badge>
                  </div>
                </div>

                <h3 className="text-sm font-semibold mt-4 leading-snug">{doc.title}</h3>
                <p className="text-xs text-zinc-400 mt-1.5 line-clamp-2">{doc.summary}</p>
              </div>

              <div className="mt-4 pt-4 border-t border-zinc-800/40 space-y-3">
                <div className="flex items-center justify-between text-[11px] text-zinc-500">
                  <span>Owner: {owner ? owner.name : doc.ownerId}</span>
                  <span>{doc.format} • {doc.size}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-zinc-500 flex items-center gap-1">
                    <Clock className="w-3 h-3" /> {doc.uploadedAt}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Button size="sm" variant="secondary" onClick={() => setPreviewDoc(doc)}>
                      <Eye className="w-3.5 h-3.5" /> Preview
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => handleDownload(doc)}>
                      <Download className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Preview Modal */}
      <Modal
        open={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
        title={previewDoc?.title || ''}
        subtitle={previewDoc ? `${previewDoc.id} • ${previewDoc.category} • ${previewDoc.accessLevel}` : ''}
      >
        {previewDoc && (
          <div className="space-y-4">
            {securitySettings.documentWatermarking && (
              <div className="px-3.5 py-2 rounded-xl bg-indigo-500/10 border border-indigo-500/30 text-xs text-indigo-500 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <ShieldCheck className="w-4 h-4" /> Watermark Active: {currentUser.name} ({currentUser.id})
                </span>
                <span className="text-[10px] uppercase tracking-wider">Audit Logged</span>
              </div>
            )}

            <div
              className={`p-6 rounded-xl border min-h-[180px] space-y-3 text-sm ${
                isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-[#0e0f12] border-[#25272e]'
              }`}
            >
              <p className="text-xs font-mono text-zinc-500">
                TRILUMINA IT LABS SOLUTIONS PVT. LTD. — DOCUMENT METADATA PREVIEW
              </p>
              <p className="leading-relaxed">{previewDoc.summary}</p>
              <div className="grid grid-cols-2 gap-3 pt-3 text-xs text-zinc-500">
                <p>Uploaded By: <strong className={isLight ? 'text-zinc-900' : 'text-zinc-200'}>{previewDoc.uploadedBy}</strong></p>
                <p>Upload Date: <strong className={isLight ? 'text-zinc-900' : 'text-zinc-200'}>{previewDoc.uploadedAt}</strong></p>
                <p>Expiry / Review: <strong className={isLight ? 'text-zinc-900' : 'text-zinc-200'}>{previewDoc.expiryDate}</strong></p>
                <p>Format / Size: <strong className={isLight ? 'text-zinc-900' : 'text-zinc-200'}>{previewDoc.format} ({previewDoc.size})</strong></p>
              </div>
            </div>

            <div className="flex flex-wrap justify-between items-center gap-2 pt-2">
              {previewDoc.status !== 'Verified' && can('vault', 'approve') ? (
                <Button variant="success" size="sm" onClick={() => handleVerifyDoc(previewDoc.id)}>
                  <CheckCircle2 className="w-4 h-4" /> Approve & Verify Document
                </Button>
              ) : (
                <div />
              )}
              <div className="flex gap-2">
                <Button variant="secondary" onClick={() => setPreviewDoc(null)}>
                  Close
                </Button>
                <Button onClick={() => handleDownload(previewDoc)}>
                  <Download className="w-4 h-4" /> Download Copy
                </Button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Upload Modal */}
      <Modal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        title="Upload Document to Vault"
        subtitle="Files are classified by access level and linked to the employee record"
      >
        <form onSubmit={handleUpload} className="space-y-4">
          <InputField
            label="Document Title"
            required
            placeholder="e.g., Form 12BB Investment Proof 2026"
            value={docForm.title}
            onChange={(e) => setDocForm({ ...docForm, title: e.target.value })}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <SelectField
              label="Category"
              value={docForm.category}
              onChange={(e) => setDocForm({ ...docForm, category: e.target.value })}
              options={CATEGORIES.filter((c) => c !== 'All')}
            />
            <SelectField
              label="Access Classification"
              value={docForm.accessLevel}
              onChange={(e) => setDocForm({ ...docForm, accessLevel: e.target.value })}
              options={['Internal', 'Confidential', 'Restricted']}
            />
            {can('vault', 'approve') && (
              <SelectField
                label="Assign Owner"
                value={docForm.ownerId}
                onChange={(e) => setDocForm({ ...docForm, ownerId: e.target.value })}
                options={[
                  { value: 'All Employees', label: 'All Employees (Company-wide)' },
                  ...employees.map((emp) => ({ value: emp.id, label: `${emp.name} (${emp.id})` })),
                ]}
              />
            )}
            <InputField
              label="Expiry / Review Date (optional)"
              type="date"
              value={docForm.expiryDate === '—' ? '' : docForm.expiryDate}
              onChange={(e) => setDocForm({ ...docForm, expiryDate: e.target.value })}
            />
          </div>
          <InputField
            label="Document Summary"
            placeholder="Brief description of contents..."
            value={docForm.summary}
            onChange={(e) => setDocForm({ ...docForm, summary: e.target.value })}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setUploadOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Encrypt & Upload</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
