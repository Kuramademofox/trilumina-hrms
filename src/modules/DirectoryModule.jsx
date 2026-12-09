import React, { useState, useMemo } from 'react';
import {
  Plus,
  Mail,
  Phone,
  MapPin,
  Briefcase,
  LayoutGrid,
  List,
  Building2,
  UserCheck,
  Shield,
} from 'lucide-react';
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
} from '../components/UI';

export default function DirectoryModule({ globalSearch = '' }) {
  const {
    employees,
    setEmployees,
    can,
    notify,
    logAudit,
    setActiveModule,
    theme,
    securitySettings,
  } = useHrms();

  const isLight = theme === 'light';
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('All');
  const [modeFilter, setModeFilter] = useState('All');
  const [viewType, setViewType] = useState('grid');
  const [selectedEmp, setSelectedEmp] = useState(null);
  const [addOpen, setAddOpen] = useState(false);

  const [newEmp, setNewEmp] = useState({
    name: '',
    role: '',
    department: 'Engineering',
    practice: 'App & Web Development',
    email: '',
    phone: '+91 ',
    location: 'Hyderabad Studio',
    workMode: 'Hybrid',
    status: 'Active',
    ctcAnnual: 1200000,
    skills: 'React, TypeScript, Node.js',
  });

  const departments = ['All', ...new Set(employees.map((e) => e.department))];

  const filtered = useMemo(() => {
    const q = (search || globalSearch).toLowerCase().trim();
    return employees.filter((e) => {
      const matchDept = deptFilter === 'All' || e.department === deptFilter;
      const matchMode = modeFilter === 'All' || e.workMode === modeFilter;
      const matchQ =
        !q ||
        e.name.toLowerCase().includes(q) ||
        e.id.toLowerCase().includes(q) ||
        e.role.toLowerCase().includes(q) ||
        e.department.toLowerCase().includes(q) ||
        e.skills.some((s) => s.toLowerCase().includes(q));
      return matchDept && matchMode && matchQ;
    });
  }, [employees, search, globalSearch, deptFilter, modeFilter]);

  const handleAddEmployee = (e) => {
    e.preventDefault();
    if (!newEmp.name.trim() || !newEmp.email.trim()) return;
    const nextNum = String(employees.length + 1).padStart(3, '0');
    const id = `TRI-${nextNum}`;
    const created = {
      id,
      name: newEmp.name.trim(),
      role: newEmp.role.trim() || 'Software Engineer',
      department: newEmp.department,
      practice: newEmp.practice,
      email: newEmp.email.trim(),
      phone: newEmp.phone.trim(),
      location: newEmp.location,
      workMode: newEmp.workMode,
      employmentType: 'Full-Time',
      status: newEmp.status,
      joinDate: '2026-12-10',
      managerId: 'TRI-002',
      avatarColor: '#ea580c',
      skills: newEmp.skills
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      bio: `Member of Trilumina ${newEmp.department} practice.`,
      emergencyContact: { name: 'Pending Update', relation: 'Family', phone: '—' },
      ctcAnnual: Number(newEmp.ctcAnnual) || 1200000,
      leaveBalance: { casual: 6, sick: 6, earned: 12, compOff: 0 },
      statutory: {
        pan: 'PENDINGKYC1',
        aadhaarMasked: 'XXXX-XXXX-0000',
        uan: 'Pending Allocation',
        pfNumber: `AP/HYD/0048291/${nextNum}`,
        esicNumber: 'Pending Verification',
        taxRegime: 'New',
        ptState: 'Telangana',
        gratuityEligible: false,
        kycVerified: false,
        bank: {
          bankName: 'Pending Verification',
          accountFull: '000000000000',
          accountMasked: '••••••••0000',
          ifsc: 'PENDING0000',
          branch: 'Hyderabad',
          accountType: 'Salary Savings',
          verified: false,
        },
      },
    };
    setEmployees((prev) => [created, ...prev]);
    logAudit(`Onboarded Employee ${created.id} (${created.name})`, 'Employee Directory', 'Info');
    notify(`Added ${created.name} (${id}) to directory`);
    setAddOpen(false);
    setNewEmp({
      name: '',
      role: '',
      department: 'Engineering',
      practice: 'App & Web Development',
      email: '',
      phone: '+91 ',
      location: 'Hyderabad Studio',
      workMode: 'Hybrid',
      status: 'Active',
      ctcAnnual: 1200000,
      skills: 'React, TypeScript, Node.js',
    });
  };

  const canViewPii = can('directory', 'viewPII') && !securitySettings.maskPiiByDefault;

  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow="People & Org Structure"
        title="Employee Directory & Profiles"
        subtitle={`${employees.length} Trilumina specialists across Engineering, Design, Strategy, QA & Operations`}
        actions={
          <>
            <div className="flex rounded-xl border border-[#282a33] overflow-hidden">
              <button
                onClick={() => setViewType('grid')}
                className={`p-2 cursor-pointer ${viewType === 'grid' ? 'bg-[#ea580c] text-white' : 'text-zinc-400'}`}
                title="Grid View"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewType('table')}
                className={`p-2 cursor-pointer ${viewType === 'table' ? 'bg-[#ea580c] text-white' : 'text-zinc-400'}`}
                title="Table View"
              >
                <List className="w-4 h-4" />
              </button>
            </div>
            {can('directory', 'create') && (
              <Button onClick={() => setAddOpen(true)}>
                <Plus className="w-4 h-4" /> Add Employee
              </Button>
            )}
          </>
        }
      />

      {/* Filter Bar */}
      <Card className="p-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <InputField
            placeholder="Filter by name, ID, role, skill..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="md:col-span-2"
          />
          <SelectField
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            options={departments}
          />
          <SelectField
            value={modeFilter}
            onChange={(e) => setModeFilter(e.target.value)}
            options={['All', 'Hybrid', 'On-Site', 'Remote']}
          />
        </div>
      </Card>

      {/* Grid or Table */}
      {viewType === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((emp) => {
            const manager = employees.find((m) => m.id === emp.managerId);
            return (
              <Card
                key={emp.id}
                onClick={() => setSelectedEmp(emp)}
                className="p-5 cursor-pointer hover:border-[#ea580c]/60 transition-all"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={emp.name} color={emp.avatarColor} size="md" />
                    <div className="min-w-0">
                      <p className="font-semibold text-sm truncate">{emp.name}</p>
                      <p className="text-xs text-zinc-400 truncate">{emp.role}</p>
                    </div>
                  </div>
                  <Badge
                    tone={
                      emp.status === 'Active'
                        ? 'emerald'
                        : emp.status === 'On Leave'
                        ? 'amber'
                        : 'purple'
                    }
                  >
                    {emp.status}
                  </Badge>
                </div>

                <div className="mt-4 pt-4 border-t border-zinc-800/40 space-y-2 text-xs text-zinc-400">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-zinc-500" /> {emp.department}
                    </span>
                    <span className="font-mono text-[11px] text-zinc-500">{emp.id}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-zinc-500" /> {emp.location}
                    </span>
                    <Badge tone="neutral">{emp.workMode}</Badge>
                  </div>
                  <div className="flex items-center gap-1.5 truncate">
                    <Mail className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                    <span className="truncate">{emp.email}</span>
                  </div>
                  {manager && (
                    <div className="flex items-center gap-1.5 text-[11px] text-zinc-500">
                      <UserCheck className="w-3.5 h-3.5" /> Reports to {manager.name}
                    </div>
                  )}
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {emp.skills.slice(0, 3).map((sk) => (
                    <span
                      key={sk}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-medium ${
                        isLight ? 'bg-zinc-100 text-zinc-700' : 'bg-[#1c1e25] text-zinc-300'
                      }`}
                    >
                      {sk}
                    </span>
                  ))}
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className={`border-b ${isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-[#101115] border-[#25272e]'}`}>
              <tr className="text-zinc-500 uppercase tracking-wider text-[10px]">
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">Role & Practice</th>
                <th className="px-4 py-3">Department</th>
                <th className="px-4 py-3">Location / Mode</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/40">
              {filtered.map((emp) => (
                <tr
                  key={emp.id}
                  onClick={() => setSelectedEmp(emp)}
                  className="cursor-pointer hover:bg-[#ea580c]/5 transition-colors"
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <Avatar name={emp.name} color={emp.avatarColor} size="sm" />
                      <div>
                        <p className="font-semibold">{emp.name}</p>
                        <p className="text-[11px] text-zinc-500">{emp.id} • {emp.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium">{emp.role}</p>
                    <p className="text-[11px] text-zinc-500">{emp.practice}</p>
                  </td>
                  <td className="px-4 py-3">{emp.department}</td>
                  <td className="px-4 py-3">
                    {emp.location} <span className="text-zinc-500">({emp.workMode})</span>
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={emp.status === 'Active' ? 'emerald' : emp.status === 'On Leave' ? 'amber' : 'purple'}>
                      {emp.status}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {/* Employee Profile Detail Modal */}
      <Modal
        open={Boolean(selectedEmp)}
        onClose={() => setSelectedEmp(null)}
        title={selectedEmp?.name || ''}
        subtitle={selectedEmp ? `${selectedEmp.id} • ${selectedEmp.role}` : ''}
      >
        {selectedEmp && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <Avatar name={selectedEmp.name} color={selectedEmp.avatarColor} size="lg" />
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-lg font-semibold">{selectedEmp.name}</h4>
                    <Badge tone={selectedEmp.status === 'Active' ? 'emerald' : 'amber'}>
                      {selectedEmp.status}
                    </Badge>
                  </div>
                  <p className="text-xs text-zinc-400">{selectedEmp.practice}</p>
                  <p className="text-xs text-zinc-500 mt-0.5">Joined {selectedEmp.joinDate}</p>
                </div>
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setSelectedEmp(null);
                    setActiveModule('statutory');
                  }}
                >
                  <Shield className="w-3.5 h-3.5" /> Statutory & Bank
                </Button>
              </div>
            </div>

            <p className="text-sm text-zinc-300 leading-relaxed">{selectedEmp.bio}</p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className={`p-4 rounded-xl border space-y-2 ${isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-[#101115] border-[#25272e]'}`}>
                <p className="font-semibold uppercase tracking-wider text-[10px] text-zinc-500">Contact & Location</p>
                <p className="flex items-center gap-2"><Mail className="w-3.5 h-3.5 text-[#fb923c]" /> {selectedEmp.email}</p>
                <p className="flex items-center gap-2">
                  <Phone className="w-3.5 h-3.5 text-[#fb923c]" />
                  {canViewPii ? selectedEmp.phone : '+91 ••••• •' + selectedEmp.phone.slice(-4)}
                </p>
                <p className="flex items-center gap-2"><MapPin className="w-3.5 h-3.5 text-[#fb923c]" /> {selectedEmp.location} ({selectedEmp.workMode})</p>
                <p className="flex items-center gap-2"><Briefcase className="w-3.5 h-3.5 text-[#fb923c]" /> {selectedEmp.employmentType}</p>
              </div>

              <div className={`p-4 rounded-xl border space-y-2 ${isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-[#101115] border-[#25272e]'}`}>
                <p className="font-semibold uppercase tracking-wider text-[10px] text-zinc-500">Reporting & Emergency</p>
                <p>
                  <span className="text-zinc-500">Reporting Manager: </span>
                  {employees.find((m) => m.id === selectedEmp.managerId)?.name || 'Founder / Board'}
                </p>
                <p>
                  <span className="text-zinc-500">Direct Reports: </span>
                  {employees.filter((m) => m.managerId === selectedEmp.id).length} members
                </p>
                <p>
                  <span className="text-zinc-500">Emergency Contact: </span>
                  {selectedEmp.emergencyContact.name} ({selectedEmp.emergencyContact.relation})
                </p>
                <p className="text-zinc-400">
                  {canViewPii ? selectedEmp.emergencyContact.phone : 'Masked per Privacy Policy'}
                </p>
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-2">Core Skills</p>
              <div className="flex flex-wrap gap-2">
                {selectedEmp.skills.map((s) => (
                  <Badge key={s} tone="terracotta">{s}</Badge>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Add Employee Modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Onboard New Trilumina Employee"
        subtitle="Creates employee record with default leave wallet and pending statutory KYC track"
      >
        <form onSubmit={handleAddEmployee} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <InputField
              label="Full Name"
              required
              placeholder="e.g., Aarav Patel"
              value={newEmp.name}
              onChange={(e) => setNewEmp({ ...newEmp, name: e.target.value })}
            />
            <InputField
              label="Work Email"
              type="email"
              required
              placeholder="aarav@trilumina.in"
              value={newEmp.email}
              onChange={(e) => setNewEmp({ ...newEmp, email: e.target.value })}
            />
            <InputField
              label="Job Title / Role"
              required
              placeholder="Full-Stack Developer"
              value={newEmp.role}
              onChange={(e) => setNewEmp({ ...newEmp, role: e.target.value })}
            />
            <SelectField
              label="Department"
              value={newEmp.department}
              onChange={(e) => setNewEmp({ ...newEmp, department: e.target.value })}
              options={['Engineering', 'Design & UX', 'Strategy & Consulting', 'Human Resources', 'Quality Assurance', 'Infrastructure', 'Finance & Payroll']}
            />
            <SelectField
              label="Work Mode"
              value={newEmp.workMode}
              onChange={(e) => setNewEmp({ ...newEmp, workMode: e.target.value })}
              options={['Hybrid', 'On-Site', 'Remote']}
            />
            <InputField
              label="Annual CTC (INR)"
              type="number"
              value={newEmp.ctcAnnual}
              onChange={(e) => setNewEmp({ ...newEmp, ctcAnnual: e.target.value })}
            />
          </div>
          <InputField
            label="Skills (comma-separated)"
            value={newEmp.skills}
            onChange={(e) => setNewEmp({ ...newEmp, skills: e.target.value })}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Create Employee Record</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
