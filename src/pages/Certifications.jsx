import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { base44 } from '@/lib/data';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import { Plus, Wallet, ClipboardList, Award, X, Loader2 } from 'lucide-react';
import { certStatus } from '@/lib/certStatus';
import { displayName } from '@/lib/displayName';
import { useAuth } from '@/lib/AuthContext';
import usePermissions from '@/hooks/usePermissions';
import usePageAccess from '@/hooks/usePageAccess';
import ExpiringSummary from '@/components/certifications/ExpiringSummary';
import CertTableSection from '@/components/certifications/CertTableSection';
import CompletionTableSection from '@/components/certifications/CompletionTableSection';
import CertWalletCard from '@/components/certifications/CertWalletCard';
import CertFormDialog from '@/components/certifications/CertFormDialog';
import CompletionFormDialog from '@/components/certifications/CompletionFormDialog';

const TABS = [
  { key: 'certs', label: 'Certifications', icon: Award },
  { key: 'wallet', label: 'Digital Wallet', icon: Wallet },
  { key: 'completions', label: 'Completion Records', icon: ClipboardList },
];

export default function Certifications() {
  const [params, setParams] = useSearchParams();
  const staffFilter = params.get('staff');
  const { user } = useAuth();
  const { isAdmin } = usePermissions();
  const { can } = usePageAccess();
  const canCreate = can('certifications', 'create');
  const canEdit = can('certifications', 'edit');
  const canDelete = can('certifications', 'delete');

  const [certs, setCerts] = useState([]);
  const [completions, setCompletions] = useState([]);
  const [staff, setStaff] = useState([]);
  const [classTypes, setClassTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('certs');
  const [certModalOpen, setCertModalOpen] = useState(false);
  const [certEditing, setCertEditing] = useState(null);
  const [compModalOpen, setCompModalOpen] = useState(false);
  const [compEditing, setCompEditing] = useState(null);
  const { toast } = useToast();

  const loadAll = async () => {
    setLoading(true);
    try {
      const [c, comp, s, ct] = await Promise.all([
        base44.entities.StaffCertification.list('-created_date', 5000),
        base44.entities.CourseCompletion.list('-created_date', 5000),
        base44.entities.StaffProfile.list(),
        base44.entities.ClassType.list(),
      ]);
      setCerts(c || []);
      setCompletions(comp || []);
      setStaff(s || []);
      setClassTypes(ct || []);
    } catch (e) {
      toast({ variant: 'destructive', title: 'Failed to load certifications', description: e.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadAll(); }, []);

  // Employees only ever see their own records and their own wallet.
  const myStaffId = staff.find((s) => s.user_id === user?.id)?.id;
  const scopeCerts = isAdmin ? certs : certs.filter((c) => c.staff_id === myStaffId);
  const scopeCompletions = isAdmin ? completions : completions.filter((c) => c.staff_id === myStaffId);

  const filteredCerts = staffFilter && isAdmin ? scopeCerts.filter((c) => c.staff_id === staffFilter) : scopeCerts;
  const filteredCompletions = staffFilter && isAdmin ? scopeCompletions.filter((c) => c.staff_id === staffFilter) : scopeCompletions;

  const counts = {
    total: scopeCerts.length,
    active: scopeCerts.filter((c) => certStatus(c.expiration_date) === 'active').length,
    expiring: scopeCerts.filter((c) => certStatus(c.expiration_date) === 'expiring').length,
    expired: scopeCerts.filter((c) => certStatus(c.expiration_date) === 'expired').length,
  };

  const staffNameFor = (id) => {
    const person = staff.find((s) => s.id === id);
    return person ? displayName(person) : 'Unknown';
  };
  const filterStaffName = staffFilter ? staffNameFor(staffFilter) : null;

  const saveCert = async (data) => {
    try {
      const payload = { ...data, user_id: staff.find((s) => s.id === data.staff_id)?.user_id || '' };
      if (certEditing) {
        await base44.entities.StaffCertification.update(certEditing.id, payload);
        toast({ title: 'Certification updated' });
      } else {
        await base44.entities.StaffCertification.create(payload);
        toast({ title: 'Certification added' });
      }
      setCertModalOpen(false);
      setCertEditing(null);
      loadAll();
    } catch (e) {
      toast({ variant: 'destructive', title: 'Save failed', description: e.message });
    }
  };

  const deleteCert = async (c) => {
    if (!confirm(`Remove ${c.certification_name} for ${staffNameFor(c.staff_id)}?`)) return;
    try {
      await base44.entities.StaffCertification.delete(c.id);
      toast({ title: 'Certification removed' });
      loadAll();
    } catch (e) {
      toast({ variant: 'destructive', title: 'Delete failed' });
    }
  };

  const saveCompletion = async (data) => {
    try {
      const payload = { ...data, user_id: staff.find((s) => s.id === data.staff_id)?.user_id || '' };
      if (compEditing) {
        await base44.entities.CourseCompletion.update(compEditing.id, payload);
        toast({ title: 'Record updated' });
      } else {
        await base44.entities.CourseCompletion.create(payload);
        toast({ title: 'Record added' });
      }
      setCompModalOpen(false);
      setCompEditing(null);
      loadAll();
    } catch (e) {
      toast({ variant: 'destructive', title: 'Save failed', description: e.message });
    }
  };

  const deleteCompletion = async (c) => {
    if (!confirm('Remove this completion record?')) return;
    try {
      await base44.entities.CourseCompletion.delete(c.id);
      toast({ title: 'Record removed' });
      loadAll();
    } catch (e) {
      toast({ variant: 'destructive', title: 'Delete failed' });
    }
  };

  const clearFilter = () => setParams({});

  const walletStaff = isAdmin ? staff : staff.filter((s) => s.id === myStaffId);
  const walletByStaff = walletStaff
    .map((s) => ({ staff: s, certs: filteredCerts.filter((c) => c.staff_id === s.id) }))
    .filter((g) => g.certs.length > 0);

  return (
    <div className="p-8 max-w-6xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-neutral-900">Certifications</h1>
          <p className="text-sm text-neutral-500 mt-1">Track credentials, expiration, wallets, and course completions</p>
        </div>
        {canCreate && (
          <div className="flex gap-2">
            <Button onClick={() => { setCertEditing(null); setCertModalOpen(true); }} className="bg-blue-600 hover:bg-blue-700">
              <Plus className="w-4 h-4 mr-1" /> Certification
            </Button>
            <Button variant="outline" onClick={() => { setCompEditing(null); setCompModalOpen(true); }}>
              <Plus className="w-4 h-4 mr-1" /> Completion
            </Button>
          </div>
        )}
      </div>

      {staffFilter && filterStaffName && (
        <div className="mb-4 flex items-center gap-2 text-sm bg-red-50 text-red-700 border border-red-100 rounded-lg px-3 py-2">
          <span>Filtered to <strong>{filterStaffName}</strong></span>
          <button onClick={clearFilter} className="ml-auto hover:text-red-900"><X className="w-4 h-4" /></button>
        </div>
      )}

      <div className="mb-6"><ExpiringSummary counts={counts} /></div>

      <div className="flex gap-1 mb-4 border-b border-neutral-200">
        {TABS.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`flex items-center gap-2 px-4 py-2.5 text-base font-medium border-b-2 -mb-px transition-colors ${
                tab === t.key ? 'border-neutral-300 text-blue-900 bg-white' : 'border-transparent text-neutral-900 bg-neutral-300'
              }`}
            >
              <Icon className="w-4 h-4" /> {t.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-neutral-300" /></div>
      ) : tab === 'certs' ? (
        <CertTableSection
          certs={filteredCerts}
          onEdit={canEdit ? (c) => { setCertEditing(c); setCertModalOpen(true); } : undefined}
          onDelete={canDelete ? deleteCert : undefined}
          staffNameFor={staffNameFor}
        />
      ) : tab === 'completions' ? (
        <CompletionTableSection
          completions={filteredCompletions}
          onEdit={canEdit ? (c) => { setCompEditing(c); setCompModalOpen(true); } : undefined}
          onDelete={canDelete ? deleteCompletion : undefined}
          staffNameFor={staffNameFor}
        />
      ) : (
        <div className="space-y-6">
          {walletByStaff.length === 0 && <div className="text-center text-neutral-400 py-12">No certifications in wallets yet.</div>}
          {walletByStaff.map((g) => (
            <div key={g.staff.id}>
              <h3 className="text-sm font-semibold text-neutral-700 mb-2">{displayName(g.staff)}'s Wallet</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {g.certs.map((c) => <CertWalletCard key={c.id} cert={c} />)}
              </div>
            </div>
          ))}
        </div>
      )}

      <CertFormDialog open={certModalOpen} onOpenChange={(o) => { setCertModalOpen(o); if (!o) setCertEditing(null); }} staffList={staff} classTypes={classTypes} editing={certEditing} onSaved={saveCert} />
      <CompletionFormDialog open={compModalOpen} onOpenChange={(o) => { setCompModalOpen(o); if (!o) setCompEditing(null); }} staffList={staff} classTypes={classTypes} editing={compEditing} onSaved={saveCompletion} />
    </div>
  );
}