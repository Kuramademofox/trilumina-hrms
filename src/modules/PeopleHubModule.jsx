import React, { useState, useMemo, useEffect } from 'react';
import {
  Plus,
  ArrowLeft,
  Mail,
  Phone,
  MapPin,
  Edit3,
  Eye,
  EyeOff,
  CheckCircle2,
  UserCheck,
  Landmark,
  FileText,
  Laptop,
  ReceiptIndianRupee,
  Save,
  KeyRound,
  UserX,
  UserPlus,
  Trash2,
  LogOut,
  Camera,
} from 'lucide-react';
import { api } from '../api/client';
import { useHrms } from '../context/HrmsContext';
import {
  Card,
  SectionHeader,
  Badge,
  Button,
  Avatar,
  Modal,
  InputField,
  SelectField,
  SegmentedTabs,
  ImageUploadTile,
  compressImageToDataUrl,
  formatINR,
} from '../components/UI';

export default function PeopleHubModule({ globalSearch = '' }) {
  const {
    employees,
    staffEmployees,
    updateEmployee,
    refreshData,
    currentUser,
    isOwner,
    isAdminOrHr,
    isPrivileged,
    canViewPersonal,
    canEditPersonal,
    canEditPayroll,
    canEditWorkMode,
    canAccessPrivate,
    canViewTeamRecord,
    documents,
    assets,
    payslips,
    can,
    notify,
    logAudit,
    securitySettings,
    theme,
    navigateTo,
  } = useHrms();

  const isDark = theme === 'dark';
  const isEmployeeOnly = !isPrivileged;
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('All');
  const [selectedId, setSelectedId] = useState(null);
  const [profileTab, setProfileTab] = useState('profile');
  const [addOpen, setAddOpen] = useState(false);
  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [editBankOpen, setEditBankOpen] = useState(false);
  const [resetPwdOpen, setResetPwdOpen] = useState(false);
  const [resetPwdVal, setResetPwdVal] = useState('');
  const [revealed, setRevealed] = useState(false);
  const [lightbox, setLightbox] = useState(null);
  const [kycImages, setKycImages] = useState({ panImage: null, aadhaarImage: null });

  const uploadEmpImage = async (empId, field, dataUrl) => {
    try {
      await api(`/api/employees/${empId}/images`, {
        method: 'POST',
        body: JSON.stringify({ field, dataUrl }),
      });
      if (field === 'panImage' || field === 'aadhaarImage') {
        setKycImages((prev) => ({ ...prev, [field]: dataUrl }));
      }
      await refreshData();
      notify(dataUrl ? 'Image saved to database' : 'Image removed');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleSwitchWorkMode = async (empId, nextMode, e) => {
    if (e) e.stopPropagation();
    try {
      await api(`/api/employees/${empId}/work-mode`, {
        method: 'PATCH',
        body: JSON.stringify({ workMode: nextMode }),
      });
      await refreshData();
      notify(
        ['Remote', 'Hybrid'].includes(nextMode)
          ? `Switched to ${nextMode === 'Remote' ? 'WFH (Remote)' : 'Hybrid (WFH)'} — screen monitoring enabled`
          : 'Switched to On-Site (Studio)'
      );
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const [newEmp, setNewEmp] = useState({
    name: '',
    email: '',
    password: '',
    rbacRole: 'Employee',
    phone: '+91 ',
    role: '',
    department: 'Engineering',
    workMode: 'Hybrid',
    location: 'Hyderabad Studio',
    managerId: 'TRI-002',
    ctcAnnual: 1200000,
    skills: 'React, TypeScript, Node.js',
    pan: '',
    uan: '',
    bankName: 'HDFC Bank',
    accountFull: '',
    ifsc: '',
  });

  const [editForm, setEditForm] = useState({});
  const [bankForm, setBankForm] = useState({});

  const departments = ['All', ...new Set(staffEmployees.map((e) => e.department))];

  const filtered = useMemo(() => {
    const q = (search || globalSearch).toLowerCase().trim();
    return staffEmployees.filter((e) => {
      if (!canViewTeamRecord(e.id)) return false;
      const deptOk = deptFilter === 'All' || e.department === deptFilter;
      const qOk =
        !q ||
        e.name.toLowerCase().includes(q) ||
        e.id.toLowerCase().includes(q) ||
        e.role.toLowerCase().includes(q) ||
        e.department.toLowerCase().includes(q);
      return deptOk && qOk;
    });
  }, [staffEmployees, search, globalSearch, deptFilter, canViewTeamRecord]);

  // Employees only ever see their own logged-in profile; Owner/HR/Managers select from employee list (Owner excluded from employee list)
  const selectedEmp = isEmployeeOnly
    ? currentUser
    : staffEmployees.find((e) => e.id === selectedId && canViewTeamRecord(e.id)) || null;

  const hasPrivateAccess = selectedEmp ? canAccessPrivate(selectedEmp.id) : false;
  const isOwnProfile = selectedEmp?.id === currentUser?.id;
  // Owner (or Manager explicitly granted by Owner) sees/edits personal details; employees see their own private info
  const canViewPii = isOwnProfile || canViewPersonal;
  const canEditAdminFields = canEditPersonal && (selectedEmp?.rbacRole !== 'Owner' || isOwner);
  const canEditSelected = isOwnProfile || canEditAdminFields;

  useEffect(() => {
    let cancelled = false;
    if (!selectedEmp?.id || !canViewPii) {
      setKycImages({ panImage: null, aadhaarImage: null });
      return;
    }
    api(`/api/employees/${selectedEmp.id}/kyc-images`)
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
  }, [selectedEmp?.id, selectedEmp?.rbacRole, canViewPii, isOwner, isOwnProfile]);

  const handleCreateEmployee = async (e) => {
    e.preventDefault();
    if (!newEmp.name.trim() || !newEmp.email.trim()) return;
    try {
      const res = await api('/api/employees', {
        method: 'POST',
        body: JSON.stringify(newEmp),
      });
      await refreshData();
      notify(`Created ${res.employee.name} (${res.employee.id}) in database`);
      setAddOpen(false);
      setSelectedId(res.employee.id);
      setProfileTab('profile');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const openEditProfile = () => {
    if (!selectedEmp) return;
    setEditForm({
      name: selectedEmp.name,
      role: selectedEmp.role,
      rbacRole: selectedEmp.rbacRole || 'Employee',
      department: selectedEmp.department,
      workMode: selectedEmp.workMode,
      location: selectedEmp.location,
      phone: selectedEmp.phone,
      status: selectedEmp.status,
      managerId: selectedEmp.managerId || '',
      ctcAnnual: selectedEmp.ctcAnnual,
      bio: selectedEmp.bio || '',
      skills: selectedEmp.skills.join(', '),
      emergencyName: selectedEmp.emergencyContact.name,
      emergencyRelation: selectedEmp.emergencyContact.relation,
      emergencyPhone: selectedEmp.emergencyContact.phone,
    });
    setEditProfileOpen(true);
  };

  const saveEditProfile = async (e) => {
    e.preventDefault();
    try {
      await updateEmployee(selectedEmp.id, {
        name: editForm.name,
        role: editForm.role,
        rbacRole: editForm.rbacRole,
        department: editForm.department,
        workMode: editForm.workMode,
        location: editForm.location,
        bio: editForm.bio,
        phone: editForm.phone,
        status: editForm.status,
        managerId: editForm.managerId || null,
        ctcAnnual: Number(editForm.ctcAnnual) || selectedEmp.ctcAnnual,
        skills: editForm.skills.split(',').map((s) => s.trim()).filter(Boolean),
        emergencyContact: {
          name: editForm.emergencyName,
          relation: editForm.emergencyRelation,
          phone: editForm.emergencyPhone,
        },
      });
      notify(`Saved profile updates for ${editForm.name}`);
      setEditProfileOpen(false);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const openEditBank = () => {
    if (!selectedEmp) return;
    setBankForm({
      pan: selectedEmp.statutory.pan,
      uan: selectedEmp.statutory.uan,
      pfNumber: selectedEmp.statutory.pfNumber,
      esicNumber: selectedEmp.statutory.esicNumber,
      taxRegime: selectedEmp.statutory.taxRegime,
      bankName: selectedEmp.statutory.bank.bankName,
      accountFull: selectedEmp.statutory.bank.accountFull,
      ifsc: selectedEmp.statutory.bank.ifsc,
      branch: selectedEmp.statutory.bank.branch,
    });
    setEditBankOpen(true);
  };

  const saveEditBank = async (e) => {
    e.preventDefault();
    const acct = (bankForm.accountFull || '').trim();
    try {
      await updateEmployee(selectedEmp.id, (prev) => ({
        ...prev,
        statutory: {
          ...prev.statutory,
          pan: bankForm.pan.toUpperCase(),
          uan: bankForm.uan,
          pfNumber: bankForm.pfNumber,
          esicNumber: bankForm.esicNumber,
          taxRegime: bankForm.taxRegime,
          bank: {
            ...prev.statutory.bank,
            bankName: bankForm.bankName,
            accountFull: acct,
            accountMasked: acct.length >= 4 ? `••••••••${acct.slice(-4)}` : '••••••••',
            ifsc: bankForm.ifsc.toUpperCase(),
            branch: bankForm.branch,
          },
        },
      }));
      notify(`Saved statutory & bank details for ${selectedEmp.name}`);
      setEditBankOpen(false);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  // UNIFIED SINGLE-EMPLOYEE WORKSPACE VIEW
  if (selectedEmp) {
    const empDocs = documents.filter(
      (d) => d.ownerId === selectedEmp.id || d.ownerId === 'All Employees'
    );
    const empAssets = assets.filter((a) => a.assignedTo === selectedEmp.id);
    const empSlips = payslips.filter((p) => p.employeeId === selectedEmp.id);
    const manager = employees.find((m) => m.id === selectedEmp.managerId);

    const activeTab = hasPrivateAccess ? profileTab : 'profile';

    return (
      <div className="space-y-6">
        {!isEmployeeOnly && (
          <button
            onClick={() => {
              setSelectedId(null);
              setRevealed(false);
            }}
            className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500 hover:text-indigo-600 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" /> Back to People Directory
          </button>
        )}

        {/* Employee Header Card */}
        <Card className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t-4 border-t-indigo-500">
          <div className="flex items-center gap-4">
            <div className="relative group">
              <Avatar name={selectedEmp.name} color={selectedEmp.avatarColor} src={selectedEmp.profileImage} size="lg" />
              {canEditSelected && (
                <label
                  title="Upload Profile Photo"
                  className="absolute -bottom-1.5 -right-1.5 w-6 h-6 rounded-full bg-indigo-600 text-white flex items-center justify-center shadow-sm cursor-pointer hover:bg-indigo-500"
                >
                  <Camera className="w-3 h-3" />
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const dataUrl = await compressImageToDataUrl(file, 500);
                      await uploadEmpImage(selectedEmp.id, 'profileImage', dataUrl);
                      e.target.value = '';
                    }}
                  />
                </label>
              )}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-serif font-medium">{selectedEmp.name}</h1>
                <Badge tone={selectedEmp.status === 'Active' ? 'emerald' : 'amber'}>
                  {selectedEmp.status}
                </Badge>
                <Badge tone={selectedEmp.workMode === 'Remote' ? 'sky' : selectedEmp.workMode === 'Hybrid' ? 'terracotta' : 'neutral'}>
                  {selectedEmp.workMode === 'Remote' ? 'WFH (Remote)' : selectedEmp.workMode}
                </Badge>
                <Badge tone="neutral">{selectedEmp.id}</Badge>
              </div>
              <p className="text-sm text-zinc-500 mt-0.5">
                {selectedEmp.role} • {selectedEmp.department} • {selectedEmp.location}
              </p>
              {canEditWorkMode && (
                <div className="flex flex-wrap items-center gap-2 mt-2.5">
                  <span className="text-[11px] font-semibold text-slate-500">Work Mode:</span>
                  <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
                    {[
                      { val: 'Remote', label: 'WFH' },
                      { val: 'Hybrid', label: 'Hybrid' },
                      { val: 'On-Site', label: 'On-Site' },
                    ].map((opt) => {
                      const active = selectedEmp.workMode === opt.val;
                      return (
                        <button
                          key={opt.val}
                          type="button"
                          onClick={() => handleSwitchWorkMode(selectedEmp.id, opt.val)}
                          className={`px-3 py-1 text-xs font-semibold cursor-pointer transition-colors ${
                            active
                              ? opt.val === 'Remote'
                                ? 'bg-cyan-600 text-white'
                                : opt.val === 'Hybrid'
                                ? 'bg-indigo-600 text-white'
                                : 'bg-slate-700 text-white'
                              : isDark
                              ? 'bg-[#101115] text-slate-400 hover:text-white'
                              : 'bg-white text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {canEditSelected && (
              <Button variant="secondary" size="sm" onClick={openEditProfile}>
                <Edit3 className="w-3.5 h-3.5" /> Edit Profile
              </Button>
            )}
            {canEditSelected && (
              <Button size="sm" onClick={openEditBank}>
                <Landmark className="w-3.5 h-3.5" /> Edit Bank & Statutory
              </Button>
            )}
            {isOwner && canEditSelected && !isOwnProfile && (
              <>
                <Button variant="secondary" size="sm" onClick={() => setResetPwdOpen(true)}>
                  <KeyRound className="w-3.5 h-3.5" /> Reset Password
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={async () => {
                    try {
                      await api(`/api/employees/${selectedEmp.id}/revoke-session`, { method: 'POST' });
                      notify(`Forced logout for ${selectedEmp.name}`);
                    } catch (err) {
                      notify(err.message, 'error');
                    }
                  }}
                >
                  <LogOut className="w-3.5 h-3.5" /> Force Logout
                </Button>
                {selectedEmp.isActive !== false ? (
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={async () => {
                      try {
                        await api(`/api/employees/${selectedEmp.id}/kick`, { method: 'POST' });
                        await refreshData();
                        notify(`${selectedEmp.name} kicked out & deactivated`);
                      } catch (err) {
                        notify(err.message, 'error');
                      }
                    }}
                  >
                    <UserX className="w-3.5 h-3.5" /> Kick Out
                  </Button>
                ) : (
                  <Button
                    variant="success"
                    size="sm"
                    onClick={async () => {
                      try {
                        await api(`/api/employees/${selectedEmp.id}/restore`, { method: 'POST' });
                        await refreshData();
                        notify(`Restored access for ${selectedEmp.name}`);
                      } catch (err) {
                        notify(err.message, 'error');
                      }
                    }}
                  >
                    <UserPlus className="w-3.5 h-3.5" /> Restore Access
                  </Button>
                )}
                {isOwner && (
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={async () => {
                      try {
                        await api(`/api/employees/${selectedEmp.id}`, { method: 'DELETE' });
                        await refreshData();
                        setSelectedId(null);
                        notify(`Deleted ${selectedEmp.name} from database`);
                      } catch (err) {
                        notify(err.message, 'error');
                      }
                    }}
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </Button>
                )}
              </>
            )}
          </div>
        </Card>

        {/* Tabs inside Employee Workspace */}
        <SegmentedTabs
          active={activeTab}
          onChange={setProfileTab}
          tabs={
            hasPrivateAccess
              ? [
                  { id: 'profile', label: 'Profile & Org' },
                  { id: 'statutory', label: 'Statutory & Bank' },
                  { id: 'compensation', label: 'Compensation & Leave' },
                  { id: 'docs', label: `Docs & Assets (${empDocs.length + empAssets.length})` },
                ]
              : [{ id: 'profile', label: 'Work Profile (Private Data Restricted to HR/Admin)' }]
          }
        />

        {activeTab === 'profile' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card className="p-6 space-y-3 text-sm border-l-4 border-l-indigo-500">
              <h3 className="font-semibold text-base mb-2">Work & Contact Details</h3>
              <p className="flex items-center gap-2.5 text-slate-500">
                <Mail className="w-4 h-4 text-indigo-500" /> {selectedEmp.email}
              </p>
              <p className="flex items-center gap-2.5 text-slate-500">
                <Phone className="w-4 h-4 text-emerald-500" />
                {canViewPii ? selectedEmp.phone : 'Restricted (Owner only)'}
              </p>
              <p className="flex items-center gap-2.5 text-slate-500">
                <MapPin className="w-4 h-4 text-cyan-500" /> {selectedEmp.location} ({selectedEmp.workMode})
              </p>
              <p className="flex items-center gap-2.5 text-slate-500">
                <UserCheck className="w-4 h-4 text-violet-500" /> Reports to: {manager ? manager.name : 'Founder / Board'}
              </p>
              <div className="pt-3 flex flex-wrap gap-1.5">
                {selectedEmp.skills.map((s) => (
                  <Badge key={s} tone="terracotta">{s}</Badge>
                ))}
              </div>
            </Card>

            <Card className="p-6 space-y-3 text-sm">
              <h3 className="font-semibold text-base mb-2">Emergency Contact & Joining</h3>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between py-2 border-b border-stone-200/50">
                  <span className="text-zinc-500">Join Date</span>
                  <span className="font-medium">{selectedEmp.joinDate}</span>
                </div>
                <div className="flex justify-between py-2 border-b border-stone-200/50">
                  <span className="text-zinc-500">Emergency Contact</span>
                  <span className="font-medium">
                    {selectedEmp.emergencyContact.name} ({selectedEmp.emergencyContact.relation})
                  </span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-zinc-500">Emergency Phone</span>
                  <span className="font-medium">
                    {canViewPii ? selectedEmp.emergencyContact.phone : 'Restricted (Owner only)'}
                  </span>
                </div>
              </div>
            </Card>
          </div>
        )}

        {activeTab === 'statutory' && hasPrivateAccess && (
          <Card className="p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-semibold text-base">Statutory & Bank Details</h3>
                <p className="text-xs text-zinc-500">
                  Status: {selectedEmp.statutory.kycVerified ? 'KYC & Bank Verified' : 'Verification Pending'}
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    if (!revealed && !canAccessPrivate(selectedEmp.id)) {
                      notify('Only Workspace Owners or the profile owner can reveal private details', 'error');
                      return;
                    }
                    if (!revealed) logAudit(`Revealed Bank/PAN for ${selectedEmp.id}`, 'People Hub', 'Sensitive');
                    setRevealed((r) => !r);
                  }}
                >
                  {revealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  {revealed ? 'Mask' : 'Reveal'}
                </Button>
                {!selectedEmp.statutory.kycVerified && canEditSelected && (
                  <Button
                    size="sm"
                    variant="success"
                    onClick={async () => {
                      try {
                        await api(`/api/employees/${selectedEmp.id}/verify-kyc`, { method: 'POST' });
                        await refreshData();
                        notify('KYC & Bank Verified');
                      } catch (err) {
                        notify(err.message, 'error');
                      }
                    }}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Verify KYC
                  </Button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
              {[
                { label: 'PAN', val: isOwnProfile || revealed ? selectedEmp.statutory.pan : `•••••${selectedEmp.statutory.pan.slice(-4)}` },
                { label: 'EPFO UAN', val: selectedEmp.statutory.uan },
                { label: 'PF Number', val: selectedEmp.statutory.pfNumber },
                { label: 'Bank Name', val: selectedEmp.statutory.bank.bankName },
                { label: 'Account No.', val: isOwnProfile || revealed ? selectedEmp.statutory.bank.accountFull : selectedEmp.statutory.bank.accountMasked },
                { label: 'IFSC & Branch', val: `${selectedEmp.statutory.bank.ifsc} (${selectedEmp.statutory.bank.branch})` },
              ].map((item) => (
                <div
                  key={item.label}
                  className={`p-3.5 rounded-xl border ${
                    isDark ? 'bg-[#101115] border-[#24262f]' : 'bg-stone-50/70 border-stone-200/80'
                  }`}
                >
                  <p className="text-zinc-500">{item.label}</p>
                  <p className="font-mono font-semibold text-sm mt-1">{item.val}</p>
                </div>
              ))}
            </div>

            {/* PAN & Aadhaar Card Images */}
            <div className="pt-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-3">
                KYC Identity Card Images (PAN & Aadhaar)
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <ImageUploadTile
                  label="PAN Card Image"
                  hint={`PAN: ${isOwnProfile || revealed ? selectedEmp.statutory.pan : '•••••' + selectedEmp.statutory.pan.slice(-4)}`}
                  src={kycImages.panImage}
                  canEdit={canEditSelected}
                  onUpload={(dataUrl) => uploadEmpImage(selectedEmp.id, 'panImage', dataUrl)}
                  onRemove={() => uploadEmpImage(selectedEmp.id, 'panImage', null)}
                  onPreview={(src, title) => setLightbox({ src, title })}
                />
                <ImageUploadTile
                  label="Aadhaar Card Image"
                  hint={`Aadhaar: ${selectedEmp.statutory.aadhaarMasked || 'XXXX-XXXX-0000'}`}
                  src={kycImages.aadhaarImage}
                  canEdit={canEditSelected}
                  onUpload={(dataUrl) => uploadEmpImage(selectedEmp.id, 'aadhaarImage', dataUrl)}
                  onRemove={() => uploadEmpImage(selectedEmp.id, 'aadhaarImage', null)}
                  onPreview={(src, title) => setLightbox({ src, title })}
                />
              </div>
            </div>
          </Card>
        )}

        {activeTab === 'compensation' && hasPrivateAccess && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card className="p-6 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-base">Compensation & Tax</h3>
                <Badge tone="terracotta">{selectedEmp.statutory.taxRegime} Regime</Badge>
              </div>
              <p className="text-3xl font-bold">{formatINR(selectedEmp.ctcAnnual)} <span className="text-xs font-normal text-zinc-500">/ year CTC</span></p>
              <p className="text-xs text-zinc-500">
                {empSlips.length > 0 ? `${empSlips.length} recorded monthly payslips` : 'Monthly payslip auto-computed from CTC'}
              </p>
              <Button size="sm" variant="secondary" onClick={() => navigateTo('payroll', 'payslips')}>
                <ReceiptIndianRupee className="w-3.5 h-3.5" /> Open Full Payslip & Tax Planner
              </Button>
            </Card>

            <Card className="p-6 space-y-3">
              <h3 className="font-semibold text-base">Leave Wallet</h3>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className={`p-3 rounded-xl border ${isDark ? 'border-[#25272e]' : 'border-stone-200'}`}>
                  <span className="text-zinc-500">Casual:</span> <strong>{selectedEmp.leaveBalance.casual}d</strong>
                </div>
                <div className={`p-3 rounded-xl border ${isDark ? 'border-[#25272e]' : 'border-stone-200'}`}>
                  <span className="text-zinc-500">Sick:</span> <strong>{selectedEmp.leaveBalance.sick}d</strong>
                </div>
                <div className={`p-3 rounded-xl border ${isDark ? 'border-[#25272e]' : 'border-stone-200'}`}>
                  <span className="text-zinc-500">Earned:</span> <strong>{selectedEmp.leaveBalance.earned}d</strong>
                </div>
                <div className={`p-3 rounded-xl border ${isDark ? 'border-[#25272e]' : 'border-stone-200'}`}>
                  <span className="text-zinc-500">Comp-Off:</span> <strong>{selectedEmp.leaveBalance.compOff}d</strong>
                </div>
              </div>
            </Card>
          </div>
        )}

        {activeTab === 'docs' && hasPrivateAccess && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card className="p-6 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-base flex items-center gap-2">
                  <FileText className="w-4 h-4 text-indigo-500" /> Vault Documents
                </h3>
                <Button size="sm" variant="secondary" onClick={() => navigateTo('payroll', 'vault')}>
                  Manage Vault
                </Button>
              </div>
              {empDocs.map((d) => (
                <div key={d.id} className="p-3 rounded-xl border border-stone-200/70 text-xs flex justify-between items-center">
                  <span className="font-medium truncate pr-2">{d.title}</span>
                  <Badge tone={d.status === 'Verified' ? 'emerald' : 'amber'}>{d.status}</Badge>
                </div>
              ))}
            </Card>

            <Card className="p-6 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-base flex items-center gap-2">
                  <Laptop className="w-4 h-4 text-cyan-500" /> Assigned Assets
                </h3>
                <Button size="sm" variant="secondary" onClick={() => navigateTo('time', 'tracking')}>
                  Assign Asset
                </Button>
              </div>
              {empAssets.length === 0 ? (
                <p className="text-xs text-zinc-500 py-4">No hardware assets assigned yet.</p>
              ) : (
                empAssets.map((a) => (
                  <div key={a.id} className="p-3 rounded-xl border border-stone-200/70 text-xs flex justify-between items-center">
                    <div>
                      <p className="font-medium">{a.name}</p>
                      <p className="text-[11px] text-zinc-500">{a.serial}</p>
                    </div>
                    <Badge tone="emerald">{a.condition}</Badge>
                  </div>
                ))
              )}
            </Card>
          </div>
        )}

        {/* Edit Profile Modal (Employee self-service for personal info; Owner/permitted Manager for HR/org fields) */}
        <Modal open={editProfileOpen} onClose={() => setEditProfileOpen(false)} title={`Edit Profile — ${selectedEmp.name}`}>
          <form onSubmit={saveEditProfile} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <InputField label="Full Name" required value={editForm.name || ''} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} />
              <InputField label="Mobile Phone" value={editForm.phone || ''} onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })} />
              <InputField label="Location / Address" value={editForm.location || ''} onChange={(e) => setEditForm({ ...editForm, location: e.target.value })} />
              {canEditAdminFields && (
                <>
                  <InputField label="Job Title / Role" required value={editForm.role || ''} onChange={(e) => setEditForm({ ...editForm, role: e.target.value })} />
                  <SelectField
                    label="Department"
                    value={editForm.department || 'Engineering'}
                    onChange={(e) => setEditForm({ ...editForm, department: e.target.value })}
                    options={['Talent Acquisition', 'Bench Sales', 'Human Resources', 'Engineering', 'Finance & Payroll']}
                  />
                  <SelectField
                    label="Reporting Manager"
                    value={editForm.managerId || ''}
                    onChange={(e) => setEditForm({ ...editForm, managerId: e.target.value })}
                    options={[
                      { value: '', label: 'None (Founder / Board)' },
                      ...employees.filter((m) => m.id !== selectedEmp.id).map((m) => ({ value: m.id, label: `${m.name} (${m.id})` })),
                    ]}
                  />
                  {canEditWorkMode && (
                    <SelectField
                      label="Work Mode"
                      value={editForm.workMode || 'Hybrid'}
                      onChange={(e) => setEditForm({ ...editForm, workMode: e.target.value })}
                      options={[
                        { value: 'Remote', label: 'WFH (Remote)' },
                        { value: 'Hybrid', label: 'Hybrid (WFH + Office)' },
                        { value: 'On-Site', label: 'On-Site (Studio)' },
                      ]}
                    />
                  )}
                  <SelectField label="Status" value={editForm.status || 'Active'} onChange={(e) => setEditForm({ ...editForm, status: e.target.value })} options={['Active', 'Probation', 'On Leave']} />
                </>
              )}
              {canEditPayroll && (
                <InputField label="Annual CTC (INR)" type="number" value={editForm.ctcAnnual || 0} onChange={(e) => setEditForm({ ...editForm, ctcAnnual: e.target.value })} />
              )}
              {isOwner && (
                <SelectField
                  label="Portal Access Role"
                  value={editForm.rbacRole || 'Employee'}
                  onChange={(e) => setEditForm({ ...editForm, rbacRole: e.target.value })}
                  options={['Owner', 'HR', 'Manager', 'Employee']}
                />
              )}
            </div>
            <InputField label="Bio / About" value={editForm.bio || ''} onChange={(e) => setEditForm({ ...editForm, bio: e.target.value })} />
            <InputField label="Skills (comma-separated)" value={editForm.skills || ''} onChange={(e) => setEditForm({ ...editForm, skills: e.target.value })} />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <InputField label="Emergency Name" value={editForm.emergencyName || ''} onChange={(e) => setEditForm({ ...editForm, emergencyName: e.target.value })} />
              <InputField label="Relation" value={editForm.emergencyRelation || ''} onChange={(e) => setEditForm({ ...editForm, emergencyRelation: e.target.value })} />
              <InputField label="Emergency Phone" value={editForm.emergencyPhone || ''} onChange={(e) => setEditForm({ ...editForm, emergencyPhone: e.target.value })} />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setEditProfileOpen(false)}>Cancel</Button>
              <Button type="submit"><Save className="w-4 h-4" /> Save Changes</Button>
            </div>
          </form>
        </Modal>

        {/* Edit Statutory & Bank Modal */}
        <Modal open={editBankOpen} onClose={() => setEditBankOpen(false)} title={`Statutory & Bank — ${selectedEmp.name}`}>
          <form onSubmit={saveEditBank} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <InputField label="PAN Number" required value={bankForm.pan || ''} onChange={(e) => setBankForm({ ...bankForm, pan: e.target.value })} />
              <InputField label="EPFO UAN" required value={bankForm.uan || ''} onChange={(e) => setBankForm({ ...bankForm, uan: e.target.value })} />
              <InputField label="PF Account Number" value={bankForm.pfNumber || ''} onChange={(e) => setBankForm({ ...bankForm, pfNumber: e.target.value })} />
              {(isOwner || canEditPayroll) && (
                <SelectField label="Tax Regime" value={bankForm.taxRegime || 'New'} onChange={(e) => setBankForm({ ...bankForm, taxRegime: e.target.value })} options={['New', 'Old']} />
              )}
              <InputField label="Bank Name" required value={bankForm.bankName || ''} onChange={(e) => setBankForm({ ...bankForm, bankName: e.target.value })} />
              <InputField label="Account Number" required value={bankForm.accountFull || ''} onChange={(e) => setBankForm({ ...bankForm, accountFull: e.target.value })} />
              <InputField label="IFSC Code" required value={bankForm.ifsc || ''} onChange={(e) => setBankForm({ ...bankForm, ifsc: e.target.value })} />
              <InputField label="Branch" value={bankForm.branch || ''} onChange={(e) => setBankForm({ ...bankForm, branch: e.target.value })} />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setEditBankOpen(false)}>Cancel</Button>
              <Button type="submit"><Save className="w-4 h-4" /> Save Bank & Statutory</Button>
            </div>
          </form>
        </Modal>

        {/* Reset Employee Password Modal (Owner / HR) */}
        <Modal
          open={resetPwdOpen}
          onClose={() => setResetPwdOpen(false)}
          title={`Reset Password — ${selectedEmp.name}`}
          subtitle="Sets a new login password and immediately signs out all existing sessions for this user"
          maxWidth="max-w-md"
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await api(`/api/employees/${selectedEmp.id}/reset-password`, {
                  method: 'POST',
                  body: JSON.stringify({ newPassword: resetPwdVal }),
                });
                notify(`Password reset for ${selectedEmp.name}`);
                setResetPwdVal('');
                setResetPwdOpen(false);
              } catch (err) {
                notify(err.message, 'error');
              }
            }}
            className="space-y-4"
          >
            <InputField
              label="New Password (min 6 characters)"
              type="password"
              required
              minLength={6}
              placeholder="Enter new password..."
              value={resetPwdVal}
              onChange={(e) => setResetPwdVal(e.target.value)}
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setResetPwdOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">
                <KeyRound className="w-4 h-4" /> Set New Password
              </Button>
            </div>
          </form>
        </Modal>

        {/* Image Lightbox Modal */}
        <Modal
          open={Boolean(lightbox)}
          onClose={() => setLightbox(null)}
          title={lightbox?.title || 'Document Image'}
          subtitle={`${selectedEmp.name} (${selectedEmp.id})`}
          maxWidth="max-w-3xl"
        >
          {lightbox && (
            <div className="space-y-4">
              <img
                src={lightbox.src}
                alt={lightbox.title}
                className="w-full max-h-[70vh] object-contain rounded-xl border border-stone-200 bg-black/5"
              />
            </div>
          )}
        </Modal>
      </div>
    );
  }

  // DIRECTORY LIST VIEW
  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow="Directory & Profiles"
        title="People & Profiles"
        subtitle="Click any person to view or edit their profile, bank/statutory details, payslips, documents, and assets in one place"
        actions={
          isOwner && can('directory', 'create') && (
            <Button onClick={() => setAddOpen(true)}>
              <Plus className="w-4 h-4" /> Add Employee
            </Button>
          )
        }
      />

      <div className="flex flex-col sm:flex-row gap-3">
        <InputField
          placeholder="Filter by name, role, or ID..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="flex-1"
        />
        <SelectField
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          options={departments}
          className="sm:w-56"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filtered.map((emp) => (
          <Card
            key={emp.id}
            onClick={() => {
              setSelectedId(emp.id);
              setProfileTab('profile');
            }}
            className="p-5 cursor-pointer hover:border-indigo-500/70 hover:shadow-md border-t-4 border-t-indigo-500/80"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <Avatar name={emp.name} color={emp.avatarColor} src={emp.profileImage} size="md" />
                <div className="min-w-0">
                  <p className="font-semibold text-sm truncate">{emp.name}</p>
                  <p className="text-xs text-zinc-500 truncate">{emp.role}</p>
                </div>
              </div>
              <Badge tone={emp.status === 'Active' ? 'emerald' : emp.status === 'On Leave' ? 'amber' : emp.status === 'Exited' ? 'rose' : 'purple'}>
                {emp.status}
              </Badge>
            </div>

            <div className="mt-4 pt-3 border-t border-stone-200/60 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
              <span>{emp.department} • <strong className={emp.workMode === 'Remote' ? 'text-cyan-600' : emp.workMode === 'Hybrid' ? 'text-indigo-600' : ''}>{emp.workMode === 'Remote' ? 'WFH' : emp.workMode}</strong></span>
              <span className="font-mono text-[11px]">{emp.id}</span>
            </div>

            {canEditWorkMode && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="mt-3 pt-2.5 border-t border-slate-200/50 dark:border-slate-800/60 flex items-center justify-between gap-2"
              >
                <span className="text-[11px] font-medium text-slate-500">Switch Mode:</span>
                <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
                  {[
                    { val: 'Remote', label: 'WFH' },
                    { val: 'Hybrid', label: 'Hybrid' },
                    { val: 'On-Site', label: 'On-Site' },
                  ].map((opt) => {
                    const active = emp.workMode === opt.val;
                    return (
                      <button
                        key={opt.val}
                        type="button"
                        onClick={(e) => handleSwitchWorkMode(emp.id, opt.val, e)}
                        className={`px-2 py-1 text-[10px] font-semibold cursor-pointer transition-colors ${
                          active
                            ? opt.val === 'Remote'
                              ? 'bg-cyan-600 text-white'
                              : opt.val === 'Hybrid'
                              ? 'bg-indigo-600 text-white'
                              : 'bg-slate-700 text-white'
                            : isDark
                            ? 'bg-[#101115] text-slate-400 hover:text-white'
                            : 'bg-white text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </Card>
        ))}
      </div>

      {/* Unified Add Employee Modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add New Employee"
        subtitle="Assign role, reporting manager, salary, and optional bank/PAN details in one step"
      >
        <form onSubmit={handleCreateEmployee} className="space-y-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600 mb-3">1. Basic Profile & Role</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <InputField label="Full Name" required placeholder="e.g., Aarav Patel" value={newEmp.name} onChange={(e) => setNewEmp({ ...newEmp, name: e.target.value })} />
              <InputField label="Work Email (Login ID)" type="email" required placeholder="aarav@techinfo.co" value={newEmp.email} onChange={(e) => setNewEmp({ ...newEmp, email: e.target.value })} />
              <InputField label="Login Password" type="password" placeholder="Default: Trilumina@2026" value={newEmp.password} onChange={(e) => setNewEmp({ ...newEmp, password: e.target.value })} />
              <SelectField label="Portal Access Role" value={newEmp.rbacRole} onChange={(e) => setNewEmp({ ...newEmp, rbacRole: e.target.value })} options={isOwner ? ['Employee', 'Manager', 'HR', 'Owner'] : ['Employee', 'Manager']} />
              <InputField label="Role / Title" required placeholder="Frontend Engineer" value={newEmp.role} onChange={(e) => setNewEmp({ ...newEmp, role: e.target.value })} />
              <SelectField label="Department" value={newEmp.department} onChange={(e) => setNewEmp({ ...newEmp, department: e.target.value })} options={['Talent Acquisition', 'Bench Sales', 'Human Resources', 'Engineering', 'Finance & Payroll']} />
              <SelectField
                label="Work Mode"
                value={newEmp.workMode}
                onChange={(e) => setNewEmp({ ...newEmp, workMode: e.target.value })}
                options={[
                  { value: 'Remote', label: 'WFH (Remote)' },
                  { value: 'Hybrid', label: 'Hybrid (WFH + Office)' },
                  { value: 'On-Site', label: 'On-Site (Studio)' },
                ]}
              />
              <SelectField
                label="Reporting Manager"
                value={newEmp.managerId}
                onChange={(e) => setNewEmp({ ...newEmp, managerId: e.target.value })}
                options={employees.map((m) => ({ value: m.id, label: `${m.name} (${m.id})` }))}
              />
              <InputField label="Annual CTC (INR)" type="number" value={newEmp.ctcAnnual} onChange={(e) => setNewEmp({ ...newEmp, ctcAnnual: e.target.value })} />
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600 mb-3">2. Statutory & Salary Bank (Optional)</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <InputField label="PAN Number" placeholder="ABCDE1234F" value={newEmp.pan} onChange={(e) => setNewEmp({ ...newEmp, pan: e.target.value })} />
              <InputField label="EPFO UAN" placeholder="101234567890" value={newEmp.uan} onChange={(e) => setNewEmp({ ...newEmp, uan: e.target.value })} />
              <InputField label="Bank Name" value={newEmp.bankName} onChange={(e) => setNewEmp({ ...newEmp, bankName: e.target.value })} />
              <InputField label="Account Number" placeholder="50100..." value={newEmp.accountFull} onChange={(e) => setNewEmp({ ...newEmp, accountFull: e.target.value })} />
              <InputField label="IFSC Code" placeholder="HDFC0000512" value={newEmp.ifsc} onChange={(e) => setNewEmp({ ...newEmp, ifsc: e.target.value })} />
              <InputField label="Skills" value={newEmp.skills} onChange={(e) => setNewEmp({ ...newEmp, skills: e.target.value })} />
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-violet-600 mb-3">3. Profile, PAN & Aadhaar Images (Optional)</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              {[
                { key: 'profileImage', label: 'Profile Photo', max: 500 },
                { key: 'panImage', label: 'PAN Card Image', max: 1000 },
                { key: 'aadhaarImage', label: 'Aadhaar Image', max: 1000 },
              ].map((imgField) => (
                <label
                  key={imgField.key}
                  className="p-3 rounded-xl border border-dashed border-slate-300 flex flex-col items-center justify-center gap-1.5 cursor-pointer hover:border-indigo-500 text-center"
                >
                  {newEmp[imgField.key] ? (
                    <img src={newEmp[imgField.key]} alt={imgField.label} className="w-16 h-12 object-cover rounded-lg" />
                  ) : (
                    <Camera className="w-4 h-4 text-zinc-400" />
                  )}
                  <span className="font-semibold text-[11px]">
                    {newEmp[imgField.key] ? `${imgField.label} Ready` : `Upload ${imgField.label}`}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const dataUrl = await compressImageToDataUrl(file, imgField.max);
                      setNewEmp((prev) => ({ ...prev, [imgField.key]: dataUrl }));
                    }}
                  />
                </label>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button type="submit">Create & Open Profile</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
