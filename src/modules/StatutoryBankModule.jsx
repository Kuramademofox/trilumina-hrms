import React, { useState, useEffect } from 'react';
import {
  Landmark,
  Eye,
  EyeOff,
  CheckCircle2,
  ShieldAlert,
  Edit3,
  Lock,
} from 'lucide-react';
import { api } from '../api/client';
import { useHrms } from '../context/HrmsContext';
import { COMPANY_INFO } from '../data/mockData';
import {
  Card,
  SectionHeader,
  Badge,
  Button,
  Modal,
  InputField,
  SelectField,
  ImageUploadTile,
} from '../components/UI';

export default function StatutoryBankModule() {
  const {
    employees,
    updateEmployee,
    refreshData,
    currentUser,
    isOwner,
    canViewPersonal,
    canEditPersonal,
    can,
    notify,
    logAudit,
    securitySettings,
    theme,
  } = useHrms();

  const isLight = theme === 'light';
  const isOwnerUser = isOwner;
  const canManageAll = isOwnerUser || canViewPersonal;
  const [selectedId, setSelectedId] = useState(currentUser.id);
  const [revealed, setRevealed] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [lightbox, setLightbox] = useState(null);
  const [kycImages, setKycImages] = useState({ panImage: null, aadhaarImage: null });

  const emp = employees.find((e) => e.id === (canManageAll ? selectedId : currentUser.id)) || currentUser;
  const isOwnProfile = emp.id === currentUser.id;
  const canEditThisEmployee = isOwnProfile || isOwnerUser || (canEditPersonal && emp.rbacRole !== 'Owner');
  const canEditImages = canEditThisEmployee;

  useEffect(() => {
    let cancelled = false;
    if (!emp?.id || (!canViewPersonal && !isOwnProfile)) {
      setKycImages({ panImage: null, aadhaarImage: null });
      return;
    }
    api(`/api/employees/${emp.id}/kyc-images`)
      .then((res) => {
        if (!cancelled) {
          setKycImages({ panImage: res.panImage || null, aadhaarImage: res.aadhaarImage || null });
        }
      })
      .catch(() => {
        if (!cancelled) setKycImages({ panImage: null, aadhaarImage: null });
      });
    return () => {
      cancelled = true;
    };
  }, [emp?.id, isOwnProfile, isOwnerUser]);

  const uploadImage = async (field, dataUrl) => {
    try {
      await api(`/api/employees/${emp.id}/images`, {
        method: 'POST',
        body: JSON.stringify({ field, dataUrl }),
      });
      setKycImages((prev) => ({ ...prev, [field]: dataUrl }));
      await refreshData();
      notify(dataUrl ? 'Identity card image saved to database' : 'Image removed');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const [form, setForm] = useState({
    pan: emp.statutory.pan,
    uan: emp.statutory.uan,
    pfNumber: emp.statutory.pfNumber,
    esicNumber: emp.statutory.esicNumber,
    ptState: emp.statutory.ptState,
    bankName: emp.statutory.bank.bankName,
    accountFull: emp.statutory.bank.accountFull,
    ifsc: emp.statutory.bank.ifsc,
    branch: emp.statutory.bank.branch,
  });

  const openEditModal = () => {
    setForm({
      pan: emp.statutory.pan,
      uan: emp.statutory.uan,
      pfNumber: emp.statutory.pfNumber,
      esicNumber: emp.statutory.esicNumber,
      ptState: emp.statutory.ptState,
      bankName: emp.statutory.bank.bankName,
      accountFull: emp.statutory.bank.accountFull,
      ifsc: emp.statutory.bank.ifsc,
      branch: emp.statutory.bank.branch,
    });
    setEditOpen(true);
  };

  const handleToggleReveal = () => {
    if (!revealed) {
      if (!can('statutory', 'viewPII') && emp.id !== currentUser.id) {
        notify('Permission denied: PII reveal restricted by RBAC', 'error');
        return;
      }
      if (securitySettings.auditAllBankViews) {
        logAudit('Unmasked Bank Account & PAN Details', `${emp.id} • ${emp.name}`, 'Sensitive');
      }
    }
    setRevealed((r) => !r);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const acct = form.accountFull.trim();
    const masked = acct.length >= 4 ? `••••••••${acct.slice(-4)}` : '••••••••';
    try {
      await updateEmployee(emp.id, (item) => ({
        ...item,
        statutory: {
          ...item.statutory,
          pan: form.pan.toUpperCase(),
          uan: form.uan,
          pfNumber: form.pfNumber,
          esicNumber: form.esicNumber,
          ptState: form.ptState,
          bank: {
            ...item.statutory.bank,
            bankName: form.bankName,
            accountFull: acct,
            accountMasked: masked,
            ifsc: form.ifsc.toUpperCase(),
            branch: form.branch,
          },
        },
      }));
      notify(`Saved statutory & bank details for ${emp.name}`);
      setEditOpen(false);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleVerifyKyc = async () => {
    try {
      await api(`/api/employees/${emp.id}/verify-kyc`, { method: 'POST' });
      await refreshData();
      notify(`KYC & Bank verified for ${emp.name}`);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow="Compliance & Disbursement"
        title="Statutory & Bank Fields"
        subtitle={`Employer TAN: ${COMPANY_INFO.tan} • EPF Code: ${COMPANY_INFO.pfEstablishmentCode}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canManageAll && (
              <SelectField
                value={emp.id}
                onChange={(e) => {
                  setSelectedId(e.target.value);
                  setRevealed(false);
                }}
                options={employees.map((e) => ({ value: e.id, label: `${e.name} (${e.id})` }))}
                className="min-w-[220px]"
              />
            )}
            <Button variant="secondary" onClick={handleToggleReveal}>
              {revealed ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              {revealed ? 'Mask Sensitive Fields' : 'Reveal Sensitive Fields'}
            </Button>
            {canEditThisEmployee && (
              <Button onClick={openEditModal}>
                <Edit3 className="w-4 h-4" /> Edit Fields
              </Button>
            )}
          </div>
        }
      />

      {/* KYC Status Banner */}
      <Card className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {emp.statutory.kycVerified && emp.statutory.bank.verified ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          ) : (
            <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0" />
          )}
          <div>
            <p className="text-sm font-semibold">
              {emp.name} ({emp.id}) —{' '}
              {emp.statutory.kycVerified ? 'Statutory & Bank KYC Verified' : 'Verification Pending'}
            </p>
            <p className="text-xs text-zinc-400">
              Audit Policy: {securitySettings.auditAllBankViews ? 'Every unmask event is logged to Security Audit Trail' : 'Standard logging'}
            </p>
          </div>
        </div>
        {!emp.statutory.kycVerified && can('statutory', 'approve') && (
          <Button size="sm" variant="success" onClick={handleVerifyKyc}>
            <CheckCircle2 className="w-4 h-4" /> Mark KYC & Bank Verified
          </Button>
        )}
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Statutory Identifiers */}
        <Card className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">Indian Statutory Compliance Identifiers</h2>
            <Badge tone={emp.statutory.kycVerified ? 'emerald' : 'amber'}>
              {emp.statutory.kycVerified ? 'Verified' : 'Pending KYC'}
            </Badge>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            {[
              {
                label: 'PAN Number',
                value: revealed ? emp.statutory.pan : `•••••${emp.statutory.pan.slice(-4)}`,
              },
              { label: 'Aadhaar (e-KYC Masked)', value: emp.statutory.aadhaarMasked },
              { label: 'EPFO UAN', value: emp.statutory.uan },
              { label: 'PF Member Account', value: emp.statutory.pfNumber },
              { label: 'ESIC Insurance No.', value: emp.statutory.esicNumber },
              { label: 'Professional Tax Jurisdiction', value: emp.statutory.ptState },
              { label: 'Active Tax Regime', value: `${emp.statutory.taxRegime} Regime (FY 26-27)` },
              {
                label: 'Gratuity Act Eligibility (5 yrs)',
                value: emp.statutory.gratuityEligible ? 'Eligible / Accrued' : 'Accruing (<5 yrs)',
              },
            ].map((row) => (
              <div
                key={row.label}
                className={`p-3.5 rounded-xl border ${isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-[#101115] border-[#24262f]'}`}
              >
                <p className="text-[11px] text-zinc-500">{row.label}</p>
                <p className="font-mono font-semibold text-sm mt-1">{row.value}</p>
              </div>
            ))}
          </div>
        </Card>

        {/* Bank Account Details */}
        <Card className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Landmark className="w-4 h-4 text-[#fb923c]" />
              <h2 className="text-base font-semibold">Salary Disbursement Bank Account</h2>
            </div>
            <Badge tone={emp.statutory.bank.verified ? 'emerald' : 'amber'}>
              {emp.statutory.bank.verified ? 'Penny-Drop Verified' : 'Unverified'}
            </Badge>
          </div>

          <div
            className={`p-5 rounded-2xl border space-y-4 ${
              isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-gradient-to-br from-[#16181f] to-[#101115] border-[#282b36]'
            }`}
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] text-zinc-500 uppercase tracking-wider">Primary Bank</p>
                <p className="text-lg font-bold">{emp.statutory.bank.bankName}</p>
              </div>
              <Lock className="w-4 h-4 text-zinc-500" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <p className="text-zinc-500">Account Number</p>
                <p className="font-mono text-base font-bold mt-0.5">
                  {revealed ? emp.statutory.bank.accountFull : emp.statutory.bank.accountMasked}
                </p>
              </div>
              <div>
                <p className="text-zinc-500">IFSC Code</p>
                <p className="font-mono text-base font-bold mt-0.5">{emp.statutory.bank.ifsc}</p>
              </div>
              <div>
                <p className="text-zinc-500">Branch</p>
                <p className="font-medium mt-0.5">{emp.statutory.bank.branch}</p>
              </div>
              <div>
                <p className="text-zinc-500">Account Type</p>
                <p className="font-medium mt-0.5">{emp.statutory.bank.accountType}</p>
              </div>
            </div>
          </div>

          {canManageAll && (
            <div>
              <p className="text-xs font-semibold text-zinc-500 mb-2">Company KYC Summary</p>
              <div className="flex flex-wrap gap-2">
                {employees.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => {
                      setSelectedId(item.id);
                      setRevealed(false);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] border cursor-pointer ${
                      item.id === emp.id
                        ? 'border-[#ea580c] bg-[#ea580c]/15 text-[#fb923c]'
                        : item.statutory.kycVerified
                        ? 'border-emerald-500/20 text-zinc-400'
                        : 'border-amber-500/40 text-amber-400'
                    }`}
                  >
                    {item.id} {!item.statutory.kycVerified && '• Pending'}
                  </button>
                ))}
              </div>
            </div>
          )}
        </Card>
      </div>

      {/* PAN & Aadhaar Card Images */}
      <Card className="p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold">PAN & Aadhaar Card Images</h2>
            <p className="text-xs text-zinc-500">
              Stored securely in Turso/libSQL; visible only to Workspace Owners and the profile owner (editable by Owner only)
            </p>
          </div>
          <Badge tone={(kycImages.panImage || emp.hasPanImage) && (kycImages.aadhaarImage || emp.hasAadhaarImage) ? 'emerald' : 'amber'}>
            {(kycImages.panImage || emp.hasPanImage) && (kycImages.aadhaarImage || emp.hasAadhaarImage) ? 'Both Cards Uploaded' : 'Upload Pending'}
          </Badge>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <ImageUploadTile
            label="PAN Card Image"
            hint={`PAN: ${isOwnProfile || revealed ? emp.statutory.pan : '•••••' + emp.statutory.pan.slice(-4)}`}
            src={kycImages.panImage}
            canEdit={canEditImages}
            onUpload={(dataUrl) => uploadImage('panImage', dataUrl)}
            onRemove={() => uploadImage('panImage', null)}
            onPreview={(src, title) => setLightbox({ src, title })}
          />
          <ImageUploadTile
            label="Aadhaar Card Image"
            hint={`Aadhaar: ${emp.statutory.aadhaarMasked}`}
            src={kycImages.aadhaarImage}
            canEdit={canEditImages}
            onUpload={(dataUrl) => uploadImage('aadhaarImage', dataUrl)}
            onRemove={() => uploadImage('aadhaarImage', null)}
            onPreview={(src, title) => setLightbox({ src, title })}
          />
        </div>
      </Card>

      {/* Lightbox Modal */}
      <Modal
        open={Boolean(lightbox)}
        onClose={() => setLightbox(null)}
        title={lightbox?.title || 'Identity Card'}
        subtitle={`${emp.name} (${emp.id})`}
        maxWidth="max-w-3xl"
      >
        {lightbox && (
          <img
            src={lightbox.src}
            alt={lightbox.title}
            className="w-full max-h-[70vh] object-contain rounded-xl border border-stone-200 bg-black/5"
          />
        )}
      </Modal>

      {/* Edit Statutory / Bank Modal */}
      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title={`Edit Statutory & Bank Fields — ${emp.name}`}
        subtitle="Changes are cryptographically stamped in the audit trail"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <InputField
              label="PAN Number"
              required
              value={form.pan}
              onChange={(e) => setForm({ ...form, pan: e.target.value })}
            />
            <InputField
              label="EPF UAN"
              required
              value={form.uan}
              onChange={(e) => setForm({ ...form, uan: e.target.value })}
            />
            <InputField
              label="PF Account Number"
              value={form.pfNumber}
              onChange={(e) => setForm({ ...form, pfNumber: e.target.value })}
            />
            <InputField
              label="ESIC Number"
              value={form.esicNumber}
              onChange={(e) => setForm({ ...form, esicNumber: e.target.value })}
            />
            <InputField
              label="Bank Name"
              required
              value={form.bankName}
              onChange={(e) => setForm({ ...form, bankName: e.target.value })}
            />
            <InputField
              label="Bank Account Number"
              required
              value={form.accountFull}
              onChange={(e) => setForm({ ...form, accountFull: e.target.value })}
            />
            <InputField
              label="IFSC Code"
              required
              value={form.ifsc}
              onChange={(e) => setForm({ ...form, ifsc: e.target.value })}
            />
            <InputField
              label="Branch"
              required
              value={form.branch}
              onChange={(e) => setForm({ ...form, branch: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setEditOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save & Audit Log</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
