'use client';

import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  LayoutDashboard, Users, Target, ListChecks, FileText, LogOut, Plus,
  Search, Trash2, Edit, ArrowRight, Calendar, Briefcase,
  TrendingUp, AlertTriangle, CheckCircle2, Clock, Sparkles, FileSpreadsheet,
  FileDown, ChevronRight, Wallet, Receipt, Palette, Bell,
  IndianRupee, Building2, ChevronLeft, RotateCcw, Upload, KeyRound,
  BarChart3, ClipboardCheck, ShieldCheck, Database, DownloadCloud, UploadCloud,
  MessageSquare, Menu, X, ArrowUpDown, ArrowUp, ArrowDown, Send, Loader2,
  Sun, Moon, FilePlus, PlusCircle, MinusCircle, Eye, MapPin, UserCheck, CalendarCheck, CheckSquare, Share2, Filter, User, SlidersHorizontal,
  Layers, Milestone, ChevronDown, ChevronUp, Check, CornerDownRight,
  Landmark, Gauge, Activity, Percent, CheckCheck, Timer, Award, Building,
  RefreshCw, Download, CalendarClock, AlertCircle,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Switch } from '@/components/ui/switch';

const SERVICE_TYPES = ['GST', 'Tax', 'Audit', 'Accounting', 'Other'];
const LEAD_SOURCES = ['Referral', 'Website', 'Walk-in', 'Other'];
const LEAD_STATUSES = ['New', 'In Progress', 'Converted', 'Cancelled'];
const TASK_CATEGORIES = ['Tax', 'Audit', 'GST', 'Filing', 'Internal', 'Other'];
const PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'];
const TASK_STATUSES = ['Pending', 'In Progress', 'Completed'];
const ROLES = ['admin', 'manager', 'staff'];

function useApi() {
  const tokenRef = () => (typeof window !== 'undefined' ? localStorage.getItem('ca_token') : null);
  const activeOrgRef = () => (typeof window !== 'undefined' ? localStorage.getItem('ca_active_org_id') : null);
  async function call(path, opts = {}) {
    const res = await fetch(`/api/${path}`, {
      ...opts,
      headers: {
        'Content-Type': 'application/json',
        ...(tokenRef() ? { Authorization: `Bearer ${tokenRef()}` } : {}),
        ...(activeOrgRef() ? { 'x-org-id': activeOrgRef() } : {}),
        ...(opts.headers || {}),
      },
      body: opts.body && typeof opts.body !== 'string' ? JSON.stringify(opts.body) : opts.body,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
  }
  return { call };
}

// ---------- Branding profiles ----------
// An organisation can keep several letterheads (one for each firm it bills
// under, say). Every invoice and quotation stores the profile it was issued
// with plus a copy of the printed text, so reprinting an old document keeps
// the letterhead it went out with even after the default changes.
function brandingDefaults() {
  return {
    name: 'Default',
    firmName: 'ABC & Associates, Chartered Accountants',
    firmAddress: '123 Business District, Mumbai - 400001',
    firmGstin: '27AABCU9603R1ZX',
    firmContact: 'contact@abcca.com  |  +91 98765 43210',
    firmEmail: 'contact@abcca.com',
    firmPhone: '+91 98765 43210',
    bankName: '',
    bankAccount: '',
    bankIfsc: '',
    upiId: '',
    logoBase64: '',
    primaryColor: '#0f172a',
    footerText: 'This is a computer-generated document.',
  };
}

// Starting values for a new branding: the letterhead already in use, with the
// name left blank so the admin names the new one.
function brandingTemplateFrom(profile) {
  const out = brandingDefaults();
  if (!profile) return { ...out, name: '' };
  Object.keys(out).forEach((k) => {
    if (k !== 'name' && profile[k] !== undefined && profile[k] !== null) out[k] = profile[k];
  });
  out.name = '';
  return out;
}

function activeBrandingProfiles(profiles) {
  return (Array.isArray(profiles) ? profiles : []).filter(b => b && !b.archived);
}

function defaultBrandingProfile(profiles) {
  const active = activeBrandingProfiles(profiles);
  return active.find(b => b.isDefault) || active[0] || null;
}

// What a document should print with: its own snapshot first, then the profile
// it names, then the organisation default.
function resolveDocBranding(doc, profiles) {
  const list = Array.isArray(profiles) ? profiles : [];
  const liveDefault = defaultBrandingProfile(list) || list[0] || null;
  const named = doc && doc.brandingId ? list.find(b => b.id === doc.brandingId) : null;
  const live = named || liveDefault;
  const snapshot = (doc && doc.brandingSnapshot) || null;
  const base = snapshot ? { ...(live || {}), ...snapshot } : (live || {});
  // Quotations carry their own editable copy of the firm details.
  const ownFirm = doc && (doc.firmName || doc.firmGstin || doc.firmContact || doc.firmAddress) ? {
    firmName: doc.firmName || base.firmName,
    firmAddress: doc.firmAddress || base.firmAddress,
    firmGstin: doc.firmGstin || base.firmGstin,
    firmContact: doc.firmContact || base.firmContact,
  } : {};
  return {
    ...brandingDefaults(),
    ...base,
    ...ownFirm,
    logoBase64: (live && live.logoBase64) || (snapshot && snapshot.logoBase64) || '',
  };
}

function hexToRgb(hex, fallback = [15, 23, 42]) {
  const m = /^#?([0-9a-fA-F]{6})$/.exec(String(hex || '').trim());
  if (!m) return fallback;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

async function exportToExcel(rows, filename) {
  const XLSX = await import('xlsx');
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Data');
  XLSX.writeFile(wb, filename);
}

async function generateQuotationPDF(q, branding = {}) {
  const { default: jsPDF } = await import('jspdf');
  const autoTable = (await import('jspdf-autotable')).default;
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const accent = hexToRgb(branding.primaryColor);

  doc.setFillColor(accent[0], accent[1], accent[2]);
  doc.rect(0, 0, pageW, 90, 'F');
  if (branding.logoBase64) {
    try { doc.addImage(branding.logoBase64, 'PNG', 40, 18, 56, 56); } catch {}
  }
  const xOff = branding.logoBase64 ? 108 : 40;
  doc.setTextColor(255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text(q.firmName || 'CA Firm', xOff, 40);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(q.firmAddress || '', xOff, 56);
  doc.text(q.firmContact || '', xOff, 70);
  if (q.firmGstin) doc.text(`GSTIN: ${q.firmGstin}`, xOff, 82);

  doc.setTextColor(accent[0], accent[1], accent[2]);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.text('QUOTATION', pageW - 40, 130, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`No: ${q.quotationNumber}`, pageW - 40, 148, { align: 'right' });
  doc.text(`Date: ${new Date(q.createdAt).toLocaleDateString('en-IN')}`, pageW - 40, 162, { align: 'right' });
  if (q.validUntil) doc.text(`Valid until: ${new Date(q.validUntil).toLocaleDateString('en-IN')}`, pageW - 40, 176, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('BILL TO', 40, 130);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  let y = 148;
  doc.text(q.clientName || '', 40, y); y += 14;
  if (q.companyName) { doc.text(q.companyName, 40, y); y += 14; }
  if (q.clientAddress) { doc.text(q.clientAddress, 40, y); y += 14; }
  if (q.clientEmail) { doc.text(q.clientEmail, 40, y); y += 14; }
  if (q.clientPhone) { doc.text(q.clientPhone, 40, y); y += 14; }

  const rows = (q.services || []).map((s, i) => [
    i + 1,
    s.name,
    s.description || '-',
    String(s.qty || 1),
    `INR ${Number(s.price).toLocaleString('en-IN')}`,
    `INR ${(Number(s.price) * Number(s.qty || 1)).toLocaleString('en-IN')}`,
  ]);
  autoTable(doc, {
    startY: Math.max(y + 10, 220),
    head: [['#', 'Service', 'Description', 'Qty', 'Rate', 'Amount']],
    body: rows,
    theme: 'striped',
    headStyles: { fillColor: accent, textColor: 255, fontStyle: 'bold' },
    styles: { fontSize: 9, cellPadding: 6 },
    columnStyles: {
      0: { cellWidth: 28 },
      3: { halign: 'center', cellWidth: 40 },
      4: { halign: 'right', cellWidth: 80 },
      5: { halign: 'right', cellWidth: 90 },
    },
  });

  let endY = doc.lastAutoTable.finalY + 10;
  const boxX = pageW - 240;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text('Subtotal:', boxX, endY + 14);
  doc.text(`INR ${q.subtotal.toLocaleString('en-IN')}`, pageW - 40, endY + 14, { align: 'right' });
  if (q.gstApplicable) {
    doc.text('GST (18%):', boxX, endY + 30);
    doc.text(`INR ${q.gstAmount.toLocaleString('en-IN')}`, pageW - 40, endY + 30, { align: 'right' });
    endY += 16;
  }
  doc.setDrawColor(accent[0], accent[1], accent[2]);
  doc.setLineWidth(1);
  doc.line(boxX, endY + 36, pageW - 40, endY + 36);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('TOTAL:', boxX, endY + 52);
  doc.text(`INR ${q.total.toLocaleString('en-IN')}`, pageW - 40, endY + 52, { align: 'right' });

  let tY = endY + 80;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('Terms & Conditions', 40, tY);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  const wrapped = doc.splitTextToSize(q.terms || '', pageW - 80);
  doc.text(wrapped, 40, tY + 14);

  const ph = doc.internal.pageSize.getHeight();
  doc.setDrawColor(200);
  doc.line(40, ph - 60, pageW - 40, ph - 60);
  doc.setFontSize(8);
  doc.setTextColor(100);
  doc.text(`Issued by ${q.createdByName || 'CA Firm'}`, 40, ph - 42);
  doc.text('This is a computer-generated quotation.', pageW - 40, ph - 42, { align: 'right' });

  doc.save(`${q.quotationNumber}_${(q.clientName || 'client').replace(/\s+/g, '_')}.pdf`);
}

function SortableHeader({ label, field, currentField, currentOrder, onSort, className = '' }) {
  const isRight = className.includes('text-right');
  return (
    <TableHead className={`cursor-pointer select-none hover:bg-slate-100/50 transition py-2 ${className}`} onClick={() => onSort(field)}>
      <div className={`flex items-center gap-1 ${isRight ? 'justify-end' : ''}`}>
        <span>{label}</span>
        {currentField === field ? (
          currentOrder === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-indigo-600 shrink-0" /> : <ArrowDown className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
        ) : (
          <ArrowUpDown className="w-3.5 h-3.5 text-slate-300 shrink-0" />
        )}
      </div>
    </TableHead>
  );
}

function Pagination({ currentPage, totalItems, limit, onPageChange, className = '' }) {
  const totalPages = Math.ceil(totalItems / limit) || 1;
  const canPrev = currentPage > 1;
  const canNext = currentPage < totalPages;

  return (
    <div className={`flex items-center justify-between px-4 py-3 border-t border-slate-100 bg-white ${className}`}>
      <div className="text-sm text-slate-500">
        Showing <span className="font-medium">{totalItems === 0 ? 0 : (currentPage - 1) * limit + 1}</span> to{' '}
        <span className="font-medium">{Math.min(currentPage * limit, totalItems)}</span> of{' '}
        <span className="font-medium">{totalItems}</span> results
      </div>
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={!canPrev}
          className="h-8 px-2"
        >
          <ChevronLeft className="h-4 w-4 mr-1" />
          Previous
        </Button>
        <span className="text-sm font-medium text-slate-700 px-1">
          Page {currentPage} of {totalPages}
        </span>
        <Button
          variant="outline"
          size="sm"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={!canNext}
          className="h-8 px-2"
        >
          Next
          <ChevronRight className="h-4 w-4 ml-1" />
        </Button>
      </div>
    </div>
  );
}

function App() {
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(true);
  const [view, setViewName] = useState('dashboard');
  const [viewParams, setViewParams] = useState({});

  const [theme, setTheme] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('ca_theme') || 'light';
    }
    return 'light';
  });

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const root = window.document.documentElement;
      if (theme === 'dark') {
        root.classList.add('dark');
      } else {
        root.classList.remove('dark');
      }
      localStorage.setItem('ca_theme', theme);
    }
  }, [theme]);

  function setView(name, params = {}) {
    setViewName(name);
    setViewParams(params);
  }

  useEffect(() => {
    const token = localStorage.getItem('ca_token');
    const stored = localStorage.getItem('ca_user');
    if (token && stored) {
      try {
        setUser(JSON.parse(stored));
        // Async update user from server to synchronize active org & role
        fetch('/api/auth/me', {
          headers: {
            'Authorization': `Bearer ${token}`,
            ...(localStorage.getItem('ca_active_org_id') ? { 'x-org-id': localStorage.getItem('ca_active_org_id') } : {}),
          }
        })
        .then(res => {
          if (!res.ok) {
            throw new Error(`HTTP ${res.status}`);
          }
          return res.json();
        })
        .then(data => {
          if (data.user) {
            localStorage.setItem('ca_user', JSON.stringify(data.user));
            setUser(data.user);
            if (data.user.activeOrgId) {
              localStorage.setItem('ca_active_org_id', data.user.activeOrgId);
            }
          } else {
            logout();
          }
        })
        .catch(() => {
          logout();
        });
      } catch {
        logout();
      }
    }
    setBooting(false);
  }, []);

  function handleLogin(u, token) {
    localStorage.setItem('ca_token', token);
    localStorage.setItem('ca_user', JSON.stringify(u));
    setUser(u);
    // Fetch fresh user profile with organizations and activeOrgId immediately
    fetch('/api/auth/me', {
      headers: {
        'Authorization': `Bearer ${token}`,
      }
    })
    .then(res => res.json())
    .then(data => {
      if (data.user) {
        localStorage.setItem('ca_user', JSON.stringify(data.user));
        setUser(data.user);
        if (data.user.activeOrgId) {
          localStorage.setItem('ca_active_org_id', data.user.activeOrgId);
        }
      }
    })
    .catch(() => {});
  }
  function logout() {
    localStorage.removeItem('ca_token');
    localStorage.removeItem('ca_user');
    setUser(null);
  }

  if (booting) {
    return <div className="min-h-screen flex items-center justify-center bg-slate-50">Loading...</div>;
  }
  if (!user) return <Login onLogin={handleLogin} />;
  return <Shell user={user} onUserUpdated={setUser} view={view} viewParams={viewParams} setView={setView} onLogout={logout} theme={theme} setTheme={setTheme} />;
}

function Login({ onLogin }) {
  const { call } = useApi();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setLoading(true);
    try {
      const data = await call('auth/login', { method: 'POST', body: { email, password } });
      onLogin(data.user, data.token);
      toast.success(`Welcome ${data.user.name}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex bg-gradient-to-br from-slate-50 via-white to-indigo-50/60">
      <div className="hidden lg:flex flex-1 items-center justify-center p-12 relative overflow-hidden bg-indigo-50/20 border-r border-slate-100/80">
        <div className="absolute inset-0 opacity-20">
          <div className="absolute -top-24 -left-24 w-[500px] h-[500px] bg-indigo-300 rounded-full blur-3xl animate-pulse duration-4000" />
          <div className="absolute bottom-0 right-0 w-[500px] h-[500px] bg-emerald-200 rounded-full blur-3xl animate-pulse duration-4000" />
        </div>
        <div className="relative z-10 max-w-lg text-slate-800">
          <div className="flex items-center gap-3 mb-8">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center shadow-md">
              <Briefcase className="w-5 h-5 text-white" />
            </div>
            <span className="text-xl font-bold tracking-tight text-slate-900">CA Practice Manager</span>
          </div>
          <h1 className="text-4xl font-extrabold leading-tight tracking-tight mb-6 text-slate-900">
            The modern OS for your <span className="text-indigo-600">CA firm</span>.
          </h1>
          <p className="text-sm text-slate-600 mb-8 leading-relaxed">
            Replace spreadsheets and WhatsApp chaos. Manage leads, assign tasks, generate
            beautiful PDF quotations — all in one place.
          </p>
          <div className="grid grid-cols-2 gap-4">
            {[
              { icon: Target, t: 'Lead Tracking', d: 'Full pipeline + history' },
              { icon: ListChecks, t: 'Task Workflows', d: 'Assign & track teams' },
              { icon: FileText, t: 'PDF Quotations', d: 'Auto-numbered, branded' },
              { icon: FileSpreadsheet, t: 'Excel Exports', d: 'Filter-aware downloads' },
            ].map(({ icon: Icon, t, d }) => (
              <div key={t} className="p-4 rounded-xl bg-white border border-slate-100 shadow-sm transition-all hover:shadow-md hover:-translate-y-0.5">
                <Icon className="w-5 h-5 text-indigo-600 mb-2" />
                <div className="font-semibold text-slate-900 text-sm">{t}</div>
                <div className="text-xs text-slate-500 mt-0.5">{d}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="flex-1 flex items-center justify-center p-6">
        <Card className="w-full max-w-md shadow-2xl shadow-indigo-500/10 border-slate-200/70 bg-white/95 backdrop-blur p-2 animate-fade-up">
          <CardHeader>
            <CardTitle className="text-2xl font-bold tracking-tight text-slate-900">Sign in</CardTitle>
            <CardDescription className="text-slate-500">Access your CA practice dashboard</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={submit} className="space-y-4">
              <div>
                <Label htmlFor="email" className="text-slate-700 text-xs font-semibold mb-1 block">Email</Label>
                <Input id="email" type="email" value={email} onChange={e => setEmail(e.target.value)} required className="shadow-sm" />
              </div>
              <div>
                <Label htmlFor="password" className="text-slate-700 text-xs font-semibold mb-1 block">Password</Label>
                <Input id="password" type="password" value={password} onChange={e => setPassword(e.target.value)} required className="shadow-sm" />
              </div>
              <Button type="submit" className="w-full bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-semibold shadow-lg shadow-indigo-500/25 transition-all py-2 cursor-pointer mt-2" disabled={loading}>
                {loading ? 'Signing in...' : 'Sign In'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Shell({ user, onUserUpdated, view, viewParams, setView, onLogout, theme, setTheme }) {
  const [profileOpen, setProfileOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  
  const { call } = useApi();
  const [organisations, setOrganisations] = useState([]);
  const [createOrgOpen, setCreateOrgOpen] = useState(false);
  const [newOrgName, setNewOrgName] = useState('');
  const [creatingOrg, setCreatingOrg] = useState(false);
  const [editOrgOpen, setEditOrgOpen] = useState(false);
  const [editOrgName, setEditOrgName] = useState('');
  const [editingOrg, setEditingOrg] = useState(false);

  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [installHelpOpen, setInstallHelpOpen] = useState(false);
  const [isAppInstalled, setIsAppInstalled] = useState(false);

  useEffect(() => {
    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setIsAppInstalled(true);
      toast.success('App installed successfully!');
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    if (window.matchMedia('(display-mode: standalone)').matches) {
      setIsAppInstalled(true);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  async function handleInstallApp() {
    if (!deferredPrompt) {
      setInstallHelpOpen(true);
      return;
    }
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      toast.success('Thank you for installing the app!');
    }
    setDeferredPrompt(null);
  }

  async function loadOrganisations() {
    try {
      const data = await call('organisations');
      if (data.organisations) {
        setOrganisations(data.organisations);
      }
    } catch (e) {
      console.error('Failed to load organizations:', e);
      if (e.message && (e.message.includes('Unauthorized') || e.message.includes('401'))) {
        onLogout();
      }
    }
  }

  useEffect(() => {
    loadOrganisations();
  }, [user.activeOrgId]);

  const activeOrgName = useMemo(() => {
    const active = organisations.find(o => o.id === user.activeOrgId);
    return active ? active.name : 'Default Org';
  }, [organisations, user.activeOrgId]);

  async function handleSwitchOrg(orgId, opts = {}) {
    localStorage.setItem('ca_active_org_id', orgId);
    if (!opts.silent) toast.success('Switching organization...');
    try {
      const data = await call('auth/me');
      if (data.user) {
        localStorage.setItem('ca_user', JSON.stringify(data.user));
        onUserUpdated(data.user);
        if (!opts.keepView) setView('dashboard');
      }
    } catch (e) {
      toast.error('Failed to switch organization');
    }
  }

  async function handleCreateOrg(e) {
    e.preventDefault();
    if (!newOrgName.trim()) return;
    setCreatingOrg(true);
    try {
      const data = await call('organisations', {
        method: 'POST',
        body: { name: newOrgName.trim() }
      });
      if (data.ok) {
        toast.success('Organization created successfully');
        setNewOrgName('');
        setCreateOrgOpen(false);
        if (data.organisation && data.organisation.id) {
          await handleSwitchOrg(data.organisation.id);
        }
      }
    } catch (e) {
      toast.error(e.message);
    } finally {
      setCreatingOrg(false);
    }
  }

  async function handleEditOrg(e) {
    e.preventDefault();
    if (!editOrgName.trim()) return;
    setEditingOrg(true);
    try {
      const data = await call(`organisations/${user.activeOrgId}`, {
        method: 'PUT',
        body: { name: editOrgName.trim() }
      });
      if (data.ok) {
        toast.success('Organization updated successfully');
        setEditOrgOpen(false);
        await loadOrganisations();
      }
    } catch (e) {
      toast.error(e.message);
    } finally {
      setEditingOrg(false);
    }
  }

  const navItems = useMemo(() => {
    const all = [
      { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, perm: 'dashboard' },
      { key: 'calendar', label: 'Calendar', icon: Calendar, perm: 'calendar' },
      { key: 'appointments', label: 'Appointments', icon: CalendarCheck, perm: 'appointments' },
      { key: 'leads', label: 'Leads', icon: Target, perm: 'leads' },
      { key: 'tasks', label: 'Tasks', icon: ListChecks, perm: 'tasks' },
      { key: 'department', label: 'Department', icon: Landmark, perm: 'department' },
    ];
    if (user.role !== 'staff') {
      all.push({ key: 'clients', label: 'Clients', icon: Building2, perm: 'clients' });
      all.push({ key: 'invoices', label: 'Invoices', icon: Receipt, perm: 'invoices' });
      all.push({ key: 'receivables', label: 'Receivables', icon: BarChart3, perm: 'receivables' });
    }
    all.push({ key: 'quotations', label: 'Quotations', icon: FileText, perm: 'quotations' });
    if (user.role === 'admin') {
      all.push({ key: 'organisations', label: 'Organisations', icon: Building2, perm: 'organisations' });
      all.push({ key: 'admin-users', label: 'Users', icon: UserCheck, perm: 'users' });
      all.push({ key: 'compliances', label: 'Compliances', icon: ClipboardCheck, perm: 'compliances' });
      all.push({ key: 'users', label: 'Staff', icon: Users, perm: 'users' });
      all.push({ key: 'branding', label: 'Branding', icon: Palette, perm: 'branding' });
      all.push({ key: 'backup', label: 'Backup', icon: Database, perm: 'backup' });
    }
    // Apply permissions (admin bypasses)
    if (user.role === 'admin') return all;
    const perms = user.permissions || {};
    return all.filter(item => perms[item.perm] !== false);
  }, [user.role, user.permissions]);

  function navigate(key) {
    setView(key);
    setSidebarOpen(false);
  }

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-30 md:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar — fixed on mobile (slide-out), static on desktop */}
      <aside className={`
        fixed md:static inset-y-0 left-0 z-40 w-64 flex flex-col
        bg-gradient-to-b from-white via-white to-indigo-50/70
        dark:from-slate-950 dark:via-slate-900 dark:to-indigo-950/40
        text-slate-700 dark:text-slate-200 border-r border-slate-200/70 dark:border-slate-800/80
        shadow-[0_0_50px_-28px_rgba(79,70,229,0.55)] md:shadow-none
        transform transition-transform duration-200 md:translate-x-0
        ${sidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
      `}>
        <div className="p-4 border-b border-slate-200/60 dark:border-slate-800/70 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-500 flex items-center justify-center shadow-lg shadow-indigo-500/30">
              <Briefcase className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="font-semibold text-slate-900 tracking-tight text-sm">CA Manager</div>
              <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Practice Suite</div>
            </div>
          </div>
          <button
            className="md:hidden text-slate-400 hover:text-slate-600"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Organization Switcher */}
        <div className="px-3 py-3 border-b border-slate-200/60 dark:border-slate-800/70">
          <label className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block mb-1.5">
            Active Organization
          </label>
          <div className="flex items-center gap-1.5 min-w-0">
            <select
              value={user.activeOrgId || ''}
              onChange={(e) => handleSwitchOrg(e.target.value)}
              className="flex-1 min-w-0 bg-white text-slate-700 text-xs rounded border border-slate-200 px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer truncate shadow-sm"
            >
              {organisations.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name} {o.role === 'admin' ? ' (Admin)' : ''}
                </option>
              ))}
            </select>
            {user.role === 'admin' && (
              <Button
                variant="outline"
                size="icon"
                className="w-8 h-8 rounded border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-100 bg-white shrink-0 cursor-pointer p-0 flex items-center justify-center shadow-sm"
                onClick={() => {
                  const active = organisations.find(o => o.id === user.activeOrgId);
                  setEditOrgName(active ? active.name : '');
                  setEditOrgOpen(true);
                }}
                title="Edit Organization Name"
              >
                <Edit className="w-4 h-4" />
              </Button>
            )}
            <Button
              variant="outline"
              size="icon"
              className="w-8 h-8 rounded border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-100 bg-white shrink-0 cursor-pointer p-0 flex items-center justify-center shadow-sm"
              onClick={() => setCreateOrgOpen(true)}
              title="Create New Organization"
            >
              <Plus className="w-4 h-4" />
            </Button>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
          {navItems.map(item => (
            <button
              key={item.key}
              onClick={() => navigate(item.key)}
              className={`group w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-semibold transition-all duration-200 ${
                view === item.key
                  ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-500/25 translate-x-0.5'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white hover:translate-x-0.5'
              }`}
            >
              <item.icon className={`w-4 h-4 transition-colors ${view === item.key ? 'text-white' : 'text-slate-400 group-hover:text-indigo-500 dark:group-hover:text-indigo-400'}`} />
              {item.label}
            </button>
          ))}
        </nav>
        <div className="p-3 border-t border-slate-200/60 dark:border-slate-800/70">
          {!isAppInstalled && (
            <Button
              variant="outline"
              size="sm"
              className="w-full mb-2 bg-indigo-50/50 border-indigo-100/50 text-indigo-600 hover:bg-indigo-50 hover:text-indigo-700 flex items-center justify-center gap-2 cursor-pointer text-xs shadow-sm"
              onClick={handleInstallApp}
              title="Install this app on your phone as a full-screen Web App"
            >
              <DownloadCloud className="w-4 h-4 text-indigo-500" /> Install Web App
            </Button>
          )}
          <div className="px-3 py-1.5 mb-2">
            <div className="text-xs font-semibold text-slate-800">{user.name}</div>
            <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">{user.role}</div>
          </div>
          <Button variant="outline" size="sm" className="w-full mb-2 bg-white border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900 text-xs shadow-sm" onClick={() => { setProfileOpen(true); setSidebarOpen(false); }}>
            <KeyRound className="w-3.5 h-3.5 mr-2 text-slate-400" /> My Profile
          </Button>
          <Button variant="outline" size="sm" className="w-full bg-white border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900 text-xs shadow-sm" onClick={onLogout}>
            <LogOut className="w-3.5 h-3.5 mr-2 text-slate-400" /> Logout
          </Button>
        </div>
      </aside>

      <main className="app-surface flex-1 overflow-auto min-w-0">
        <TopBar user={user} setView={setView} onMenuClick={() => setSidebarOpen(true)} activeOrgName={activeOrgName} onOpenProfile={() => setProfileOpen(true)} theme={theme} setTheme={setTheme} />
        <div className="p-3 sm:p-4 md:p-6 max-w-[1400px] mx-auto">
          {view === 'dashboard' && <Dashboard user={user} setView={setView} onOpenProfile={() => setProfileOpen(true)} />}
          {view === 'calendar' && <CalendarView user={user} setView={setView} />}
          {view === 'appointments' && <AppointmentsView user={user} viewParams={viewParams} setView={setView} />}
          {view === 'leads' && <Leads user={user} viewParams={viewParams} setView={setView} />}
          {view === 'tasks' && <Tasks user={user} viewParams={viewParams} setView={setView} />}
          {view === 'department' && <DepartmentView user={user} viewParams={viewParams} setView={setView} />}
          {view === 'clients' && <ClientsView user={user} setView={setView} viewParams={viewParams} />}
          {view === 'invoices' && <InvoicesView user={user} viewParams={viewParams} setView={setView} />}
          {view === 'receivables' && <ReceivablesView user={user} setView={setView} />}
          {view === 'quotations' && <Quotations user={user} viewParams={viewParams} setView={setView} />}
          {view === 'users' && <UsersView user={user} />}
          {view === 'branding' && <BrandingView user={user} />}
          {view === 'compliances' && <CompliancesView user={user} />}
          {view === 'organisations' && <OrganisationsView user={user} setView={setView} onSwitchOrg={handleSwitchOrg} />}
          {view === 'admin-users' && <AdminUsersView user={user} />}
          {view === 'backup' && <BackupView user={user} />}
        </div>
      </main>
      {profileOpen && <MyProfileDialog user={user} onUserUpdated={onUserUpdated} onClose={() => setProfileOpen(false)} />}
      {createOrgOpen && (
        <Dialog open={createOrgOpen} onOpenChange={setCreateOrgOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create New Organization</DialogTitle>
              <DialogDescription>
                Create a separate organization to manage different branches, clients, and teams.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleCreateOrg}>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="org-name">Organization Name</Label>
                  <Input
                    id="org-name"
                    placeholder="e.g. West Coast Branch, CA Firm LLP"
                    value={newOrgName}
                    onChange={(e) => setNewOrgName(e.target.value)}
                    required
                  />
                </div>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setCreateOrgOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={creatingOrg}>
                  {creatingOrg ? 'Creating...' : 'Create Organization'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}
      {editOrgOpen && (
        <Dialog open={editOrgOpen} onOpenChange={setEditOrgOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Edit Organization</DialogTitle>
              <DialogDescription>
                Change the name of your organization.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleEditOrg}>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="edit-org-name">Organization Name</Label>
                  <Input
                    id="edit-org-name"
                    value={editOrgName}
                    onChange={(e) => setEditOrgName(e.target.value)}
                    required
                  />
                </div>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setEditOrgOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={editingOrg}>
                  {editingOrg ? 'Saving...' : 'Save Changes'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}
      {installHelpOpen && (
        <Dialog open={installHelpOpen} onOpenChange={setInstallHelpOpen}>
          <DialogContent className="max-w-md w-[95vw] p-4 sm:p-6 bg-slate-900 border-slate-800 text-slate-100">
            <DialogHeader>
              <DialogTitle className="text-xl font-bold flex items-center gap-2 text-indigo-400">
                <DownloadCloud className="w-5 h-5 text-indigo-400" /> Install on Google Chrome
              </DialogTitle>
              <DialogDescription className="text-slate-400 text-xs sm:text-sm">
                Follow these simple steps to install the CA Practice Manager as a fast, light webapp on your Android device:
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-3 text-sm text-slate-300">
              <div className="flex gap-3 items-start">
                <div className="bg-slate-800 border border-slate-700 text-indigo-400 w-6 h-6 rounded-full flex items-center justify-center shrink-0 font-bold text-xs mt-0.5">
                  1
                </div>
                <div>
                  <p className="font-semibold text-slate-200">Open in Chrome</p>
                  <p className="text-xs text-slate-400">Ensure you are currently browsing this page using Google Chrome on your Android phone.</p>
                </div>
              </div>
              <div className="flex gap-3 items-start">
                <div className="bg-slate-800 border border-slate-700 text-indigo-400 w-6 h-6 rounded-full flex items-center justify-center shrink-0 font-bold text-xs mt-0.5">
                  2
                </div>
                <div>
                  <p className="font-semibold text-slate-200">Tap the Menu</p>
                  <p className="text-xs text-slate-400">Tap the three vertical dots menu (⋮) in Chrome's top-right corner.</p>
                </div>
              </div>
              <div className="flex gap-3 items-start">
                <div className="bg-slate-800 border border-slate-700 text-indigo-400 w-6 h-6 rounded-full flex items-center justify-center shrink-0 font-bold text-xs mt-0.5">
                  3
                </div>
                <div>
                  <p className="font-semibold text-slate-200">Select "Install app"</p>
                  <p className="text-xs text-slate-400">Choose <span className="font-bold text-slate-200">"Install app"</span> or <span className="font-bold text-slate-200">"Add to Home screen"</span> from the options menu.</p>
                </div>
              </div>
            </div>
            <DialogFooter className="pt-2 sm:pt-4 border-t border-slate-800">
              <Button type="button" className="w-full sm:w-auto bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer" onClick={() => setInstallHelpOpen(false)}>
                Got it
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

function MyProfileDialog({ user, onUserUpdated, onClose }) {
  const { call } = useApi();
  const [f, setF] = useState({
    name: user.name || '',
    email: user.email || '',
    currentPassword: '',
    newPassword: '',
    confirm: '',
    whatsappNumber: user.whatsappNumber || '',
    whatsappOptIn: !!user.whatsappOptIn,
    whatsappNotificationsEnabled: !!user.whatsappNotificationsEnabled,
    dailyRosterEnabled: !!user.dailyRosterEnabled,
    telegramChatId: user.telegramChatId || '',
    telegramOptIn: !!user.telegramOptIn,
    telegramNotificationsEnabled: !!user.telegramNotificationsEnabled,
    telegramDailyRosterEnabled: !!user.telegramDailyRosterEnabled,
  });
  const [saving, setSaving] = useState(false);
  const [testingTelegram, setTestingTelegram] = useState(false);
  const [testingWhatsApp, setTestingWhatsApp] = useState(false);
  const [sendingRoster, setSendingRoster] = useState(false);

  async function sendManualRoster() {
    if (!f.telegramChatId && !f.whatsappNumber) {
      toast.error('Please configure at least one active channel (Telegram or WhatsApp) first.');
      return;
    }
    setSendingRoster(true);
    try {
      const res = await call('auth/send-manual-roster', {
        method: 'POST',
      });
      if (res.ok) {
        toast.success(res.message || 'Daily roster generated and sent successfully!');
      } else {
        toast.error(res.error || 'Failed to send daily roster');
      }
    } catch (e) {
      toast.error(e.message || 'Error occurred while sending daily roster');
    } finally {
      setSendingRoster(false);
    }
  }

  async function testTelegram() {
    if (!f.telegramChatId) {
      toast.error('Please enter a Telegram Chat ID first');
      return;
    }
    setTestingTelegram(true);
    try {
      const res = await call('auth/test-telegram', {
        method: 'POST',
        body: { telegramChatId: f.telegramChatId },
      });
      if (res.ok) {
        toast.success('Test message sent successfully! Check your Telegram app.');
      } else {
        toast.error(res.error || 'Failed to send test message');
      }
    } catch (e) {
      toast.error(e.message || 'Error occurred while testing Telegram');
    } finally {
      setTestingTelegram(false);
    }
  }

  async function testWhatsApp() {
    if (!f.whatsappNumber) {
      toast.error('Please enter a WhatsApp Number first');
      return;
    }
    setTestingWhatsApp(true);
    try {
      const res = await call('auth/test-whatsapp', {
        method: 'POST',
        body: { whatsappNumber: f.whatsappNumber },
      });
      if (res.ok) {
        toast.success('Test template message sent successfully! Check your WhatsApp.');
      } else {
        toast.error(res.error || 'Failed to send test message');
      }
    } catch (e) {
      toast.error(e.message || 'Error occurred while testing WhatsApp');
    } finally {
      setTestingWhatsApp(false);
    }
  }

  async function submit(e) {
    e.preventDefault();
    if (f.newPassword && f.newPassword !== f.confirm) {
      toast.error('New passwords do not match');
      return;
    }
    setSaving(true);
    try {
      const res = await call('auth/profile', {
        method: 'POST',
        body: {
          name: f.name,
          email: f.email,
          currentPassword: f.currentPassword || undefined,
          newPassword: f.newPassword || undefined,
          whatsappNumber: f.whatsappNumber,
          whatsappOptIn: !!f.whatsappOptIn,
          whatsappNotificationsEnabled: !!f.whatsappNotificationsEnabled,
          dailyRosterEnabled: !!f.dailyRosterEnabled,
          telegramChatId: f.telegramChatId,
          telegramOptIn: !!f.telegramOptIn,
          telegramNotificationsEnabled: !!f.telegramNotificationsEnabled,
          telegramDailyRosterEnabled: !!f.telegramDailyRosterEnabled,
        },
      });
      toast.success('Profile updated successfully');
      if (res.user && res.token) {
        localStorage.setItem('ca_token', res.token);
        localStorage.setItem('ca_user', JSON.stringify(res.user));
        if (onUserUpdated) onUserUpdated(res.user);
      }
      onClose();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-md w-[95vw] max-h-[95vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>My Profile & Notifications</DialogTitle>
          <DialogDescription>Update your profile, security settings, and communication channels.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-3">
            <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Basic Information</div>
            <Field label="Name *">
              <Input value={f.name} onChange={e => setF({ ...f, name: e.target.value })} required />
            </Field>
            <Field label="Email * (for Login & Display)">
              <Input type="email" value={f.email} onChange={e => setF({ ...f, email: e.target.value })} required />
            </Field>
          </div>

          <Separator />

          {/* Telegram Settings */}
          <div className="space-y-3">
            <div className="text-xs font-semibold text-indigo-600 uppercase tracking-wider flex items-center gap-1.5">
              <Send className="w-3.5 h-3.5" /> Telegram Integration
            </div>
            
            <div className="p-3 bg-indigo-50/50 rounded-lg border border-indigo-100/60 text-[11px] text-slate-600 space-y-1.5 leading-relaxed">
              <div className="font-semibold text-indigo-950 flex items-center gap-1">
                🤖 How to Connect Your Telegram:
              </div>
              <ol className="list-decimal pl-4 space-y-1">
                <li>
                  Open Telegram and message <a href="https://t.me/userinfobot" target="_blank" rel="noopener noreferrer" className="underline font-bold text-indigo-700 hover:text-indigo-800">@userinfobot</a> to find your unique Chat ID.
                </li>
                <li>
                  Start the chat with the bot, and copy the numeric <strong className="text-indigo-950">Id</strong> (e.g. <code>123456789</code>) it sends.
                </li>
                <li>
                  Paste that ID in the field below, check the toggles, and click <strong className="text-indigo-950">Save Profile</strong>!
                </li>
                <li className="text-indigo-900 font-semibold mt-1">
                  ⚠️ Crucial step: Open our notification bot <a href={`https://t.me/${user?.telegramBotUsername || 'MockPracticeRosterBot'}`} target="_blank" rel="noopener noreferrer" className="underline font-bold text-indigo-600 hover:text-indigo-800">@{user?.telegramBotUsername || 'MockPracticeRosterBot'}</a> and click <strong className="text-indigo-950">/start</strong> to permit alerts.
                </li>
              </ol>
            </div>

            <Field label="Telegram Chat ID (e.g. 123456789)">
              <div className="flex gap-2">
                <Input 
                  type="text" 
                  placeholder="Paste your Telegram Chat ID here" 
                  value={f.telegramChatId || ''} 
                  onChange={e => setF({ ...f, telegramChatId: e.target.value })} 
                />
                <Button 
                  type="button" 
                  variant="outline" 
                  size="sm"
                  onClick={testTelegram}
                  disabled={testingTelegram || !f.telegramChatId}
                  className="shrink-0 text-xs border-indigo-200 text-indigo-700 hover:bg-indigo-50"
                >
                  {testingTelegram ? 'Testing...' : 'Send Test'}
                </Button>
              </div>
            </Field>

            <div className="space-y-2 pl-1">
              <label className="flex items-center space-x-2 text-sm cursor-pointer select-none">
                <input 
                  type="checkbox" 
                  checked={!!f.telegramOptIn} 
                  onChange={e => setF({ ...f, telegramOptIn: e.target.checked })} 
                  className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 h-4 w-4" 
                />
                <span className="text-slate-700 font-medium">Telegram Opt-In Confirmed</span>
              </label>
              
              <label className="flex items-center space-x-2 text-sm cursor-pointer select-none">
                <input 
                  type="checkbox" 
                  checked={!!f.telegramNotificationsEnabled} 
                  onChange={e => setF({ ...f, telegramNotificationsEnabled: e.target.checked })} 
                  className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 h-4 w-4" 
                />
                <span className="text-slate-700 font-medium">Receive Task & Lead Alerts on Telegram</span>
              </label>
              
              <label className="flex items-center space-x-2 text-sm cursor-pointer select-none">
                <input 
                  type="checkbox" 
                  checked={!!f.telegramDailyRosterEnabled} 
                  onChange={e => setF({ ...f, telegramDailyRosterEnabled: e.target.checked })} 
                  className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 h-4 w-4" 
                />
                <span className="text-slate-700 font-medium">Receive Daily PDF Roster on Telegram</span>
              </label>
            </div>
          </div>

          <Separator />

          {/* WhatsApp Settings */}
          <div className="space-y-3">
            <div className="text-xs font-semibold text-emerald-600 uppercase tracking-wider flex items-center gap-1.5">
              <MessageSquare className="w-3.5 h-3.5" /> WhatsApp Integration
            </div>

            <Field label="WhatsApp Number (with country code, e.g. 919876543210)">
              <div className="flex gap-2">
                <Input 
                  type="text" 
                  placeholder="e.g. 919876543210" 
                  value={f.whatsappNumber || ''} 
                  onChange={e => setF({ ...f, whatsappNumber: e.target.value })} 
                />
                <Button 
                  type="button" 
                  variant="outline" 
                  size="sm"
                  onClick={testWhatsApp}
                  disabled={testingWhatsApp || !f.whatsappNumber}
                  className="shrink-0 text-xs border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                >
                  {testingWhatsApp ? 'Testing...' : 'Send Test'}
                </Button>
              </div>
            </Field>

            <div className="space-y-2 pl-1">
              <label className="flex items-center space-x-2 text-sm cursor-pointer select-none">
                <input 
                  type="checkbox" 
                  checked={!!f.whatsappOptIn} 
                  onChange={e => setF({ ...f, whatsappOptIn: e.target.checked })} 
                  className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 h-4 w-4" 
                />
                <span className="text-slate-700 font-medium">WhatsApp Opt-In Confirmed</span>
              </label>
              
              <label className="flex items-center space-x-2 text-sm cursor-pointer select-none">
                <input 
                  type="checkbox" 
                  checked={!!f.whatsappNotificationsEnabled} 
                  onChange={e => setF({ ...f, whatsappNotificationsEnabled: e.target.checked })} 
                  className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 h-4 w-4" 
                />
                <span className="text-slate-700 font-medium">Receive Task & Lead Alerts on WhatsApp</span>
              </label>
              
              <label className="flex items-center space-x-2 text-sm cursor-pointer select-none">
                <input 
                  type="checkbox" 
                  checked={!!f.dailyRosterEnabled} 
                  onChange={e => setF({ ...f, dailyRosterEnabled: e.target.checked })} 
                  className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 h-4 w-4" 
                />
                <span className="text-slate-700 font-medium">Receive Daily PDF Roster on WhatsApp</span>
              </label>
            </div>
          </div>

          <Separator />

          {/* Manual Roster Dispatch */}
          <div className="space-y-3 p-3 bg-slate-50 border border-slate-200/60 rounded-lg">
            <div className="text-xs font-semibold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
              <FileDown className="w-3.5 h-3.5 text-blue-600" /> On-Demand Roster Generator
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Generate your daily performance and task roster PDF right now and send it to your configured active communication channels (WhatsApp / Telegram).
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={sendManualRoster}
              disabled={sendingRoster}
              className="w-full text-xs font-semibold bg-white border-blue-200 text-blue-700 hover:bg-blue-50/50 flex items-center justify-center gap-1.5"
            >
              {sendingRoster ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> Generating & Dispatching...
                </>
              ) : (
                <>
                  <Send className="w-3.5 h-3.5" /> Generate & Send Roster Now
                </>
              )}
            </Button>
          </div>

          <Separator />

          <div className="space-y-3">
            <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Change Password (Optional)</div>
            <Field label="Current Password">
              <Input type="password" value={f.currentPassword} onChange={e => setF({ ...f, currentPassword: e.target.value })} placeholder="Required only if changing password" />
            </Field>
            <Field label="New Password">
              <Input type="password" value={f.newPassword} onChange={e => setF({ ...f, newPassword: e.target.value })} minLength={6} placeholder="Min 6 characters" />
            </Field>
            <Field label="Confirm New Password">
              <Input type="password" value={f.confirm} onChange={e => setF({ ...f, confirm: e.target.value })} minLength={6} />
            </Field>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save Profile'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function TopBar({ user, setView, onMenuClick, activeOrgName, onOpenProfile, theme, setTheme }) {
  const { call } = useApi();
  const [q, setQ] = useState('');
  const [results, setResults] = useState(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!q.trim()) { setResults(null); return; }
    const id = setTimeout(async () => {
      try {
        const d = await call(`search?q=${encodeURIComponent(q)}`);
        setResults(d);
        setOpen(true);
      } catch {}
    }, 250);
    return () => clearTimeout(id);
  }, [q]);

  function goto(type, id) {
    setOpen(false); setQ('');
    if (type === 'lead') setView('leads', { openId: id });
    else if (type === 'task') setView('tasks', { openId: id });
    else if (type === 'client') setView('clients', { openId: id });
    else if (type === 'invoice') setView('invoices', { openId: id });
    else if (type === 'quotation') setView('quotations', { openId: id });
  }

  const total = results ? (results.leads.length + results.tasks.length + results.clients.length + results.invoices.length + results.quotations.length) : 0;

  return (
    <div className="sticky top-0 z-30 border-b border-slate-200/70 dark:border-slate-800/70 bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl">
      <div className="max-w-[1400px] mx-auto px-3 sm:px-4 md:px-6 py-2 sm:py-3 flex items-center justify-between gap-1.5 sm:gap-4">
        <button
          className="md:hidden p-2 -ml-1 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md shrink-0"
          onClick={onMenuClick}
          aria-label="Open menu"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="relative flex-1 max-w-xl min-w-[120px]">
          <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
          <Input
            placeholder="Search..."
            className="pl-9 text-sm w-full bg-slate-50 border-slate-200 dark:bg-slate-950 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
            value={q}
            onChange={e => setQ(e.target.value)}
            onFocus={() => results && setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 200)}
          />
          {open && results && (
            <div className="absolute top-full mt-1.5 left-0 right-0 bg-white dark:bg-slate-900 border dark:border-slate-800 rounded-lg shadow-xl max-h-96 overflow-y-auto z-50">
              {total === 0 && <div className="p-4 text-sm text-slate-500">No results.</div>}
              {results.leads.length > 0 && <SearchGroup title="Leads" items={results.leads.map(l => ({ id: l.id, title: l.name, sub: `${l.serviceType} • ${l.phone}`, badge: l.status }))} onClick={(id) => goto('lead', id)} />}
              {results.tasks.length > 0 && <SearchGroup title="Tasks" items={results.tasks.map(t => ({ id: t.id, title: t.title, sub: `${t.category} • ${t.priority}`, badge: t.status }))} onClick={(id) => goto('task', id)} />}
              {results.clients.length > 0 && <SearchGroup title="Clients" items={results.clients.map(c => ({ id: c.id, title: c.name, sub: c.company || c.phone }))} onClick={(id) => goto('client', id)} />}
              {results.invoices.length > 0 && <SearchGroup title="Invoices" items={results.invoices.map(i => ({ id: i.id, title: i.invoiceNumber, sub: i.clientName, badge: i.status }))} onClick={(id) => goto('invoice', id)} />}
              {results.quotations.length > 0 && <SearchGroup title="Quotations" items={results.quotations.map(q => ({ id: q.id, title: q.quotationNumber, sub: q.clientName }))} onClick={(id) => goto('quotation', id)} />}
            </div>
          )}
        </div>
        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          {activeOrgName && (
            <Badge variant="outline" className="hidden lg:flex items-center gap-1.5 px-3 py-1 bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 font-medium text-xs rounded-full">
              <Building2 className="w-3.5 h-3.5 text-indigo-500 dark:text-indigo-400" />
              {activeOrgName}
            </Badge>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full h-9 w-9 p-0 flex items-center justify-center cursor-pointer shrink-0"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
            id="theme-toggle-btn"
          >
            {theme === 'dark' ? <Sun className="w-5 h-5 text-amber-500" /> : <Moon className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 rounded-full h-9 w-9 p-0 flex items-center justify-center cursor-pointer shrink-0"
            onClick={onOpenProfile}
            title="Connect / Configure Telegram & WhatsApp Notifications"
          >
            <Send className="w-5 h-5" />
          </Button>
          <RemindersBell user={user} setView={setView} />
        </div>
      </div>
    </div>
  );
}

function SearchGroup({ title, items, onClick }) {
  return (
    <div className="border-b last:border-b-0 border-slate-100 dark:border-slate-800">
      <div className="px-3 py-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-900/50 uppercase">{title}</div>
      {items.map((it, i) => (
        <button key={i} onClick={() => onClick(it.id)} className="w-full text-left px-3 py-2 hover:bg-slate-50 dark:hover:bg-slate-800/50 flex items-center justify-between cursor-pointer">
          <div>
            <div className="text-sm font-medium text-slate-900 dark:text-slate-100">{it.title}</div>
            <div className="text-xs text-slate-500 dark:text-slate-400">{it.sub}</div>
          </div>
          {it.badge && <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">{it.badge}</span>}
        </button>
      ))}
    </div>
  );
}

function RemindersBell({ user, setView }) {
  const { call } = useApi();
  const [data, setData] = useState(null);
  const [open, setOpen] = useState(false);
  async function load() {
    try { setData(await call('reminders')); } catch {}
  }
  useEffect(() => {
    load();
    const t = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        load();
      }
    }, 60000);
    return () => clearInterval(t);
  }, []);

  const count = data ? (data.dueToday.length + data.overdue.length + data.followUpsToday.length + data.followUpsOverdue.length) : 0;
  return (
    <div className="relative">
      <Button variant="outline" size="sm" onClick={() => setOpen(!open)} className="px-2 sm:px-3 h-9 flex items-center gap-1.5 cursor-pointer">
        <Bell className="w-4 h-4" />
        <span className="hidden sm:inline">Reminders</span>
        {count > 0 && <span className="bg-red-500 text-white text-xs px-1.5 py-0.5 rounded-full">{count}</span>}
      </Button>
      {open && data && (
        <div className="absolute right-0 top-12 w-80 sm:w-96 bg-white dark:bg-slate-900 border dark:border-slate-800 rounded-lg shadow-xl z-50 max-h-[70vh] overflow-y-auto">
          <div className="p-3 border-b dark:border-slate-800 font-semibold flex items-center justify-between">
            <span className="text-slate-900 dark:text-slate-100">Reminders</span>
            <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>✕</Button>
          </div>
          <ReminderSection title="🔴 Overdue Tasks" items={data.overdue} kind="task" setView={(id) => { setView('tasks', { openId: id }); setOpen(false); }} />
          <ReminderSection title="🟡 Tasks Due Today" items={data.dueToday} kind="task" setView={(id) => { setView('tasks', { openId: id }); setOpen(false); }} />
          <ReminderSection title="🟢 Tasks Upcoming (7 days)" items={data.upcoming} kind="task" setView={(id) => { setView('tasks', { openId: id }); setOpen(false); }} />
          <ReminderSection title="📞 Follow-ups Overdue" items={data.followUpsOverdue} kind="lead" setView={(id) => { setView('leads', { openId: id }); setOpen(false); }} />
          <ReminderSection title="📞 Follow-ups Today" items={data.followUpsToday} kind="lead" setView={(id) => { setView('leads', { openId: id }); setOpen(false); }} />
          <ReminderSection title="📞 Follow-ups Upcoming" items={data.followUpsUpcoming} kind="lead" setView={(id) => { setView('leads', { openId: id }); setOpen(false); }} />
          {count === 0 && <div className="p-6 text-center text-sm text-slate-500">All caught up! 🎉</div>}
        </div>
      )}
    </div>
  );
}

function ReminderSection({ title, items, setView, kind }) {
  if (!items?.length) return null;
  const isLead = kind === 'lead';
  return (
    <div className="border-b dark:border-slate-800">
      <div className="px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-950/50">{title} ({items.length})</div>
      {items.slice(0, 5).map(it => (
        <button key={it.id} onClick={() => setView(it.id)} className="w-full text-left px-3 py-2 hover:bg-slate-50 dark:hover:bg-slate-800/50">
          <div className="text-sm font-medium text-indigo-600 dark:text-indigo-400 hover:underline">{isLead ? it.name : it.title}</div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {isLead ? `${it.serviceType} • Follow-up: ${it.followUpDate}` : `${it.category} • Due: ${it.dueDate}`}
          </div>
        </button>
      ))}
    </div>
  );
}

function TelegramBanner({ user, onOpenProfile }) {
  if (user?.telegramChatId) return null;
  return (
    <div className="bg-gradient-to-r from-indigo-50 to-indigo-100/50 dark:from-slate-900 dark:to-slate-950/50 border border-indigo-200/80 dark:border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
      <div className="flex items-start gap-3">
        <div className="p-2 bg-indigo-600 text-white rounded-lg shrink-0 shadow-sm">
          <Send className="w-5 h-5 animate-pulse" />
        </div>
        <div>
          <h4 className="text-sm font-semibold text-indigo-950 dark:text-indigo-200 flex items-center gap-1.5">
            Connect Telegram Notification System 🤖
          </h4>
          <p className="text-xs text-indigo-850 dark:text-slate-400 mt-0.5 leading-relaxed max-w-2xl">
            Never miss an update. Receive instant alerts for task assignments, lead allocation, and your daily performance PDF roster directly on Telegram.
          </p>
        </div>
      </div>
      <Button 
        size="sm" 
        className="bg-indigo-600 hover:bg-indigo-700 text-white font-medium shrink-0 cursor-pointer self-start sm:self-center shadow-sm"
        onClick={onOpenProfile}
      >
        <Send className="w-3.5 h-3.5 mr-1.5" /> Connect Now
      </Button>
    </div>
  );
}

function Dashboard({ user, setView, onOpenProfile }) {
  const { call } = useApi();
  const [data, setData] = useState(null);

  async function load() {
    try { setData(await call('dashboard')); } catch (e) { toast.error(e.message); }
  }
  useEffect(() => { load(); }, []);

  if (!data) return <div className="text-slate-500">Loading dashboard...</div>;

  if (data.role === 'staff') {
    const s = data.stats;
    const eff = data.efficiency || { completionRate: 0, onTimeEfficiencyRate: 0, completedOnTime: 0, completedLate: 0, completedTasks: s.done, totalTasks: s.allMine };
    const dept = data.deptStats || { total: 0, pending: 0, completed: 0, dueToday: 0, dueInTwoDays: 0 };
    const cards = [
      { label: 'My Tasks', value: s.allMine, icon: ListChecks, color: 'bg-indigo-50 text-indigo-600 border border-indigo-100/50', goto: () => setView('tasks', { assignedTo: user.id }) },
      { label: 'Pending', value: s.pending, icon: Clock, color: 'bg-amber-50 text-amber-600 border border-amber-100/50', goto: () => setView('tasks', { status: 'Pending', assignedTo: user.id }) },
      { label: 'Due Today', value: s.dueToday, icon: Calendar, color: 'bg-blue-50 text-blue-600 border border-blue-100/50', goto: () => setView('calendar') },
      { label: 'Overdue', value: s.overdue, icon: AlertTriangle, color: 'bg-red-50 text-red-600 border border-red-100/50', goto: () => setView('tasks', { status: 'overdue', assignedTo: user.id }) },
      { label: 'In Progress', value: s.inProg, icon: TrendingUp, color: 'bg-violet-50 text-violet-600 border border-violet-100/50', goto: () => setView('tasks', { status: 'In Progress', assignedTo: user.id }) },
      { label: 'Completed', value: s.done, icon: CheckCircle2, color: 'bg-emerald-50 text-emerald-600 border border-emerald-100/50', goto: () => setView('tasks', { status: 'Completed', assignedTo: user.id }) },
    ];
    return (
      <div className="space-y-6">
        <WelcomeHero user={user} setView={setView} subtitle="Your tasks and efficiency at a glance" />
        <TelegramBanner user={user} onOpenProfile={onOpenProfile} />
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {cards.map(c => <StatCard key={c.label} {...c} />)}
        </div>

        {/* Staff Personal Efficiency Marker */}
        <Card className="border-indigo-100 dark:border-indigo-950/60 bg-gradient-to-br from-white to-indigo-50/30 dark:from-slate-900 dark:to-indigo-950/20">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <CardTitle className="text-base flex items-center gap-2 text-indigo-950 dark:text-indigo-200">
                <Gauge className="w-5 h-5 text-indigo-600" /> My Performance & Efficiency Markers
              </CardTitle>
              <Badge className="bg-indigo-600 text-white font-semibold">Live Accuracy</Badge>
            </div>
            <CardDescription>Real-time tracked turnaround efficiency and on-time completion rates.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-3.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 shadow-xs">
                <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                  <span>Overall Completion Rate</span>
                  <Percent className="w-3.5 h-3.5 text-indigo-500" />
                </div>
                <div className="text-2xl font-bold text-slate-900 dark:text-white mb-2">{eff.completionRate}%</div>
                <div className="w-full bg-slate-100 dark:bg-slate-700 h-2 rounded-full overflow-hidden">
                  <div className="bg-indigo-600 h-full rounded-full transition-all duration-500" style={{ width: `${Math.min(100, eff.completionRate)}%` }} />
                </div>
                <div className="text-[11px] text-slate-500 mt-1.5">{eff.completedTasks} of {eff.totalTasks} total tasks completed</div>
              </div>

              <div className="p-3.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 shadow-xs">
                <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                  <span>On-Time Efficiency Rate</span>
                  <Timer className="w-3.5 h-3.5 text-emerald-500" />
                </div>
                <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mb-2">{eff.onTimeEfficiencyRate}%</div>
                <div className="w-full bg-slate-100 dark:bg-slate-700 h-2 rounded-full overflow-hidden">
                  <div className="bg-emerald-500 h-full rounded-full transition-all duration-500" style={{ width: `${Math.min(100, eff.onTimeEfficiencyRate)}%` }} />
                </div>
                <div className="text-[11px] text-slate-500 mt-1.5">{eff.completedOnTime} completed on/before due date</div>
              </div>

              <div className="p-3.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 shadow-xs">
                <div className="text-xs text-slate-500 mb-1 flex items-center justify-between">
                  <span>Completed Late</span>
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                </div>
                <div className="text-2xl font-bold text-amber-600 dark:text-amber-400">{eff.completedLate}</div>
                <div className="text-xs text-slate-500 mt-1">Delivered past the scheduled due date</div>
              </div>

              <div className="p-3.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 shadow-xs cursor-pointer hover:border-indigo-300 transition" onClick={() => setView('department')}>
                <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                  <span>Department Matters</span>
                  <Landmark className="w-3.5 h-3.5 text-blue-500" />
                </div>
                <div className="text-2xl font-bold text-slate-800 dark:text-slate-200">{dept.pending}</div>
                <div className="text-xs text-slate-500 mt-1 flex items-center gap-1.5">
                  {dept.dueToday > 0 && <Badge variant="destructive" className="text-[10px] px-1 py-0">{dept.dueToday} due today</Badge>}
                  {dept.dueInTwoDays > 0 && <Badge variant="outline" className="text-[10px] text-amber-600 border-amber-300 px-1 py-0">{dept.dueInTwoDays} due in 2d</Badge>}
                  {!dept.dueToday && !dept.dueInTwoDays && <span>{dept.total} assigned matters</span>}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <AwaitingDiscussionWidget
          items={data.awaitingDiscussion || []}
          role="staff"
          setView={setView}
        />
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Recent Tasks</CardTitle>
            <Button size="sm" variant="ghost" onClick={() => setView('tasks')}>View all <ChevronRight className="w-4 h-4 ml-1" /></Button>
          </CardHeader>
          <CardContent><RecentTasksList tasks={data.recentTasks} setView={setView} /></CardContent>
        </Card>
      </div>
    );
  }

  const l = data.leads, t = data.tasks;
  const eff = data.efficiency || { completionRate: 0, onTimeEfficiencyRate: 0, completedOnTime: 0, completedLate: 0, completedTasks: t.completed, totalTasks: t.total };
  const dept = data.deptStats || { total: 0, pending: 0, completed: 0, dueToday: 0, dueInTwoDays: 0, overdue: 0 };

  function exportStaffEfficiencyExcel() {
    if (!data.staffPerformance || !data.staffPerformance.length) {
      toast.error('No staff performance data available');
      return;
    }
    const rows = data.staffPerformance.map(s => ({
      'Staff Name': s.name,
      'Email': s.email || '-',
      'Role': s.role ? s.role.toUpperCase() : 'STAFF',
      'Total Tasks Assigned': s.assigned,
      'Completed Tasks': s.done,
      'Pending Tasks': s.pending,
      'Overdue Tasks': s.overdue || 0,
      'Completed On-Time': s.completedOnTime || 0,
      'Completed Late': s.completedLate || 0,
      'Completion Rate (%)': `${s.completionRate || 0}%`,
      'On-Time Efficiency Rate (%)': `${s.onTimeEfficiency || 0}%`,
      'Efficiency Grade': (s.onTimeEfficiency >= 90 ? 'Excellent (A+)' : s.onTimeEfficiency >= 75 ? 'Good (B)' : s.onTimeEfficiency >= 50 ? 'Average (C)' : 'Needs Improvement (D)')
    }));
    exportToExcel(rows, `staff_efficiency_analysis_${new Date().toISOString().slice(0, 10)}.xlsx`);
    toast.success(`Exported efficiency analysis for ${rows.length} staff members`);
  }

  return (
    <div className="space-y-6">
      <WelcomeHero user={user} setView={setView} subtitle="Practice overview — drill down into performance, department notices, and lead pipelines" />
      <TelegramBanner user={user} onOpenProfile={onOpenProfile} />

      {/* Practice Efficiency Markers Hero Card */}
      <Card className="border-indigo-100 dark:border-indigo-950/60 bg-gradient-to-r from-indigo-50/50 via-white to-purple-50/40 dark:from-slate-900 dark:via-slate-900 dark:to-indigo-950/30">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <CardTitle className="text-base flex items-center gap-2 text-indigo-950 dark:text-indigo-200">
                <Gauge className="w-5 h-5 text-indigo-600" /> Overall Organization Efficiency & Turnaround Markers
              </CardTitle>
              <CardDescription className="mt-0.5">
                Automated tracking of task turnaround times, on-time delivery percentages, and staff execution rate.
              </CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={exportStaffEfficiencyExcel} className="border-indigo-200 hover:bg-indigo-50 text-indigo-700 dark:text-indigo-300">
              <FileSpreadsheet className="w-4 h-4 mr-1.5 text-emerald-600" />
              Export Staff Efficiency (Excel)
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Total Completion % */}
            <div className="p-4 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 shadow-xs">
              <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                <span className="font-semibold text-slate-700 dark:text-slate-300">Overall Completion Rate</span>
                <span className="text-indigo-600 font-bold">{eff.completionRate}%</span>
              </div>
              <div className="text-3xl font-extrabold text-slate-900 dark:text-white mb-2">{eff.completionRate}%</div>
              <div className="w-full bg-slate-100 dark:bg-slate-700 h-2.5 rounded-full overflow-hidden">
                <div className="bg-indigo-600 h-full rounded-full transition-all duration-500" style={{ width: `${Math.min(100, eff.completionRate)}%` }} />
              </div>
              <div className="text-xs text-slate-500 mt-2 flex justify-between">
                <span>{eff.completedTasks} completed</span>
                <span>{eff.totalTasks} total</span>
              </div>
            </div>

            {/* On-Time Completion Rate % */}
            <div className="p-4 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 shadow-xs">
              <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                <span className="font-semibold text-emerald-800 dark:text-emerald-300">On-Time Efficiency Rate</span>
                <span className="text-emerald-600 font-bold">{eff.onTimeEfficiencyRate}%</span>
              </div>
              <div className="text-3xl font-extrabold text-emerald-600 dark:text-emerald-400 mb-2">{eff.onTimeEfficiencyRate}%</div>
              <div className="w-full bg-slate-100 dark:bg-slate-700 h-2.5 rounded-full overflow-hidden">
                <div className="bg-emerald-500 h-full rounded-full transition-all duration-500" style={{ width: `${Math.min(100, eff.onTimeEfficiencyRate)}%` }} />
              </div>
              <div className="text-xs text-slate-500 mt-2 flex justify-between">
                <span className="text-emerald-600 font-medium">✓ {eff.completedOnTime} On-Time</span>
                <span className="text-amber-600 font-medium">⚠ {eff.completedLate} Late</span>
              </div>
            </div>

            {/* Turnaround Health Status */}
            <div className="p-4 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 shadow-xs">
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center justify-between">
                <span>Turnaround Quality</span>
                <Award className="w-4 h-4 text-amber-500" />
              </div>
              <div className="text-lg font-bold text-slate-800 dark:text-slate-100 mt-1">
                {eff.onTimeEfficiencyRate >= 85 ? '🌟 High Efficiency' : eff.onTimeEfficiencyRate >= 65 ? '👍 Steady Flow' : '⚠️ Attention Needed'}
              </div>
              <p className="text-xs text-slate-500 mt-1">
                {eff.completedOnTime} tasks delivered strictly on schedule. {eff.completedLate} completed after deadline.
              </p>
            </div>

            {/* Department Quick Widget */}
            <div
              className="p-4 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 shadow-xs cursor-pointer hover:border-indigo-400 transition"
              onClick={() => setView('department')}
            >
              <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                <span className="flex items-center gap-1.5"><Landmark className="w-4 h-4 text-blue-600" /> Department Matters</span>
                <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
              </div>
              <div className="flex items-baseline gap-2 mt-1">
                <div className="text-2xl font-bold text-slate-900 dark:text-white">{dept.pending}</div>
                <span className="text-xs text-slate-500">active notices / visits</span>
              </div>
              <div className="mt-2.5 flex items-center gap-1.5 flex-wrap">
                {dept.dueToday > 0 ? (
                  <Badge variant="destructive" className="text-[11px] py-0.5 animate-pulse">
                    ⏰ {dept.dueToday} Due Today
                  </Badge>
                ) : null}
                {dept.dueInTwoDays > 0 ? (
                  <Badge variant="outline" className="text-[11px] text-amber-700 border-amber-400 bg-amber-50 py-0.5">
                    📢 {dept.dueInTwoDays} Due in 2 Days
                  </Badge>
                ) : null}
                {dept.dueToday === 0 && dept.dueInTwoDays === 0 && (
                  <span className="text-xs text-emerald-600 font-medium">All department replies on track</span>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <div>
        <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-3 flex items-center gap-2 uppercase tracking-wider"><Target className="w-4 h-4" /> LEADS</div>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <StatCard label="Total" value={l.total} icon={Target} color="bg-slate-50 text-slate-600 border border-slate-100 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700" goto={() => setView('leads')} />
          <StatCard label="New" value={l.new} icon={Sparkles} color="bg-blue-50 text-blue-600 border border-blue-100/50 dark:bg-blue-950/40 dark:text-blue-400 dark:border-blue-900/30" goto={() => setView('leads', { status: 'New' })} />
          <StatCard label="In Progress" value={l.inProgress} icon={TrendingUp} color="bg-amber-50 text-amber-600 border border-amber-100/50 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-900/30" goto={() => setView('leads', { status: 'In Progress' })} />
          <StatCard label="Converted" value={l.converted} icon={CheckCircle2} color="bg-emerald-50 text-emerald-600 border border-emerald-100/50 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-900/30" goto={() => setView('leads', { status: 'Converted' })} />
          <StatCard label="Cancelled" value={l.cancelled} icon={AlertTriangle} color="bg-red-50 text-red-600 border border-red-100/50 dark:bg-red-950/40 dark:text-red-400 dark:border-red-900/30" goto={() => setView('leads', { status: 'Cancelled' })} />
        </div>
      </div>
      <div>
        <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-3 flex items-center gap-2 uppercase tracking-wider"><ListChecks className="w-4 h-4" /> TASKS</div>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <StatCard label="Total" value={t.total} icon={ListChecks} color="bg-slate-50 text-slate-600 border border-slate-100 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700" goto={() => setView('tasks')} />
          <StatCard label="Pending" value={t.pending} icon={Clock} color="bg-amber-50 text-amber-600 border border-amber-100/50 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-900/30" goto={() => setView('tasks', { status: 'Pending' })} />
          <StatCard label="In Progress" value={t.inProgress} icon={TrendingUp} color="bg-violet-50 text-violet-600 border border-violet-100/50 dark:bg-violet-950/40 dark:text-violet-400 dark:border-violet-900/30" goto={() => setView('tasks', { status: 'In Progress' })} />
          <StatCard label="Completed" value={t.completed} icon={CheckCircle2} color="bg-emerald-50 text-emerald-600 border border-emerald-100/50 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-900/30" goto={() => setView('tasks', { status: 'Completed' })} />
          <StatCard label="Overdue" value={t.overdue} icon={AlertTriangle} color="bg-red-50 text-red-600 border border-red-100/50 dark:bg-red-950/40 dark:text-red-400 dark:border-red-900/30" goto={() => setView('tasks', { status: 'overdue' })} />
        </div>
      </div>
      <AwaitingDiscussionWidget
        items={data.awaitingDiscussion || []}
        role={data.role}
        setView={setView}
      />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Comprehensive Staff Efficiency & Performance Table */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between flex-wrap gap-2">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <Users className="w-5 h-5 text-indigo-600" />
                Staff Performance & Efficiency Analysis
              </CardTitle>
              <CardDescription>Individual completion metrics, on-time delivery percentages, and task loads.</CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="outline" onClick={exportStaffEfficiencyExcel} className="h-8 text-xs">
                <FileSpreadsheet className="w-3.5 h-3.5 mr-1.5 text-emerald-600" />
                Export Excel
              </Button>
              {user.role === 'admin' && (
                <Button size="sm" variant="ghost" onClick={() => setView('users')} className="h-8 text-xs">
                  Manage Staff <ChevronRight className="w-3.5 h-3.5 ml-1" />
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Staff Member</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead className="text-right">Assigned</TableHead>
                    <TableHead className="text-right">Completed</TableHead>
                    <TableHead className="text-right">On-Time</TableHead>
                    <TableHead className="text-right">Late</TableHead>
                    <TableHead className="text-right">Pending</TableHead>
                    <TableHead className="text-right">Overdue</TableHead>
                    <TableHead className="text-center min-w-[130px]">Completion %</TableHead>
                    <TableHead className="text-center min-w-[130px]">On-Time Rate %</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.staffPerformance.map(s => (
                    <TableRow key={s.id} className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50" onClick={() => setView('tasks', { assignedTo: s.id })}>
                      <TableCell className="font-medium text-indigo-600 dark:text-indigo-400">
                        {s.name}
                        {s.email && <div className="text-[11px] text-slate-400 font-normal">{s.email}</div>}
                      </TableCell>
                      <TableCell><Badge variant="outline" className="capitalize text-xs">{s.role}</Badge></TableCell>
                      <TableCell className="text-right font-semibold">{s.assigned}</TableCell>
                      <TableCell className="text-right text-emerald-600 font-semibold hover:underline" onClick={(e) => { e.stopPropagation(); setView('tasks', { assignedTo: s.id, status: 'Completed' }); }}>{s.done}</TableCell>
                      <TableCell className="text-right text-emerald-700 font-medium">{s.completedOnTime || 0}</TableCell>
                      <TableCell className="text-right text-amber-600 font-medium">{s.completedLate || 0}</TableCell>
                      <TableCell className="text-right text-amber-600 hover:underline" onClick={(e) => { e.stopPropagation(); setView('tasks', { assignedTo: s.id, status: 'Pending' }); }}>{s.pending}</TableCell>
                      <TableCell className="text-right text-red-600 font-semibold">{s.overdue || 0}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2 justify-center">
                          <div className="w-16 bg-slate-100 dark:bg-slate-700 h-2 rounded-full overflow-hidden">
                            <div className="bg-indigo-600 h-full rounded-full" style={{ width: `${Math.min(100, s.completionRate || 0)}%` }} />
                          </div>
                          <span className="text-xs font-bold text-slate-700 dark:text-slate-300 w-10 text-right">{s.completionRate || 0}%</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2 justify-center">
                          <div className="w-16 bg-slate-100 dark:bg-slate-700 h-2 rounded-full overflow-hidden">
                            <div className="bg-emerald-500 h-full rounded-full" style={{ width: `${Math.min(100, s.onTimeEfficiency || 0)}%` }} />
                          </div>
                          <span className={`text-xs font-bold w-10 text-right ${(s.onTimeEfficiency || 0) >= 80 ? 'text-emerald-600' : (s.onTimeEfficiency || 0) >= 60 ? 'text-amber-600' : 'text-red-600'}`}>
                            {s.onTimeEfficiency || 0}%
                          </span>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                  {(!data.staffPerformance || !data.staffPerformance.length) && (
                    <TableRow><TableCell colSpan={10} className="text-center text-slate-500 py-6">No staff members found.</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Recent Activity</CardTitle>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="leads">
              <TabsList>
                <TabsTrigger value="leads">Leads</TabsTrigger>
                <TabsTrigger value="tasks">Tasks</TabsTrigger>
              </TabsList>
              <TabsContent value="leads" className="mt-3">
                <ul className="space-y-2">
                  {data.recentLeads.map(l => (
                    <li key={l.id} onClick={() => setView('leads', { openId: l.id })} className="flex items-center justify-between text-sm border-b pb-2 cursor-pointer hover:bg-slate-50 -mx-2 px-2 py-1 rounded">
                      <div>
                        <div className="font-medium text-indigo-600 hover:underline">{l.name}</div>
                        <div className="text-xs text-slate-500">{l.serviceType} • {l.source}</div>
                      </div>
                      <StatusBadge status={l.status} />
                    </li>
                  ))}
                  {!data.recentLeads.length && <li className="text-sm text-slate-500">No leads yet.</li>}
                </ul>
                <div className="mt-2 text-right">
                  <Button size="sm" variant="ghost" onClick={() => setView('leads')}>View all leads <ChevronRight className="w-4 h-4 ml-1" /></Button>
                </div>
              </TabsContent>
              <TabsContent value="tasks" className="mt-3">
                <RecentTasksList tasks={data.recentTasks} setView={setView} />
                <div className="mt-2 text-right">
                  <Button size="sm" variant="ghost" onClick={() => setView('tasks')}>View all tasks <ChevronRight className="w-4 h-4 ml-1" /></Button>
                </div>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}


function AwaitingDiscussionWidget({ items, role, setView }) {
  if (!items || items.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-amber-600" />
            {role === 'staff' ? 'My Discussions in Progress' : 'Tasks Awaiting My Discussion'}
            <Badge variant="outline" className="ml-1">0</Badge>
          </CardTitle>
          <CardDescription>
            {role === 'staff'
              ? 'Tasks you flagged for guidance from an admin / manager. None pending.'
              : 'Tasks where a staff member is awaiting your input. All clear!'}
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  function openTask(t) {
    setView('tasks', { openId: t.id, discussion: role === 'staff' ? 'mine' : 'me' });
  }

  function fmtDate(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    return d.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  }

  return (
    <Card className="border-l-4 border-l-amber-400">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <CardTitle className="text-base flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-amber-600" />
              {role === 'staff' ? 'My Discussions in Progress' : 'Tasks Awaiting My Discussion'}
              <Badge className="bg-amber-500 hover:bg-amber-600">{items.length}</Badge>
            </CardTitle>
            <CardDescription className="mt-1">
              {role === 'staff'
                ? "Tasks you've flagged for guidance — still awaiting a manager / admin response."
                : 'Staff have flagged these tasks for your input — please review and resolve.'}
            </CardDescription>
          </div>
          {role !== 'staff' && (
            <Button size="sm" variant="outline" onClick={() => setView('tasks', { discussion: 'me' })}>
              View all in Tasks <ChevronRight className="w-4 h-4 ml-1" />
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        <div className="divide-y border rounded-md overflow-hidden">
          {items.map(t => (
            <button
              key={t.id}
              onClick={() => openTask(t)}
              className="w-full text-left px-3 py-2.5 hover:bg-amber-50 transition flex items-start justify-between gap-3"
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-medium text-slate-800 truncate">{t.title}</span>
                  <StatusBadge status={t.status} />
                  <PriorityBadge priority={t.priority} />
                </div>
                <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5">
                  {t.clientName && <span>Client: {t.clientName}</span>}
                  {t.discussionRaisedByName && role !== 'staff' && (
                    <span>🗣️ Raised by <b>{t.discussionRaisedByName}</b></span>
                  )}
                  {t.discussionRaisedAt && <span>{fmtDate(t.discussionRaisedAt)}</span>}
                  {t.dueDate && <span>Due {new Date(t.dueDate).toLocaleDateString()}</span>}
                  {(t.comments?.length > 0) && (
                    <span className="inline-flex items-center gap-0.5"><MessageSquare className="w-3 h-3" /> {t.comments.length}</span>
                  )}
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 mt-1 flex-shrink-0" />
            </button>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function StatCard({ label, value, icon: Icon, color, goto }) {
  return (
    <Card
      onClick={goto}
      className={`group relative overflow-hidden transition-all duration-300 border-slate-200/80 dark:border-slate-800 ${goto ? 'cursor-pointer hover:-translate-y-1 hover:shadow-xl hover:border-indigo-300 dark:hover:border-indigo-800' : ''}`}
    >
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-indigo-500/0 via-violet-500/0 to-fuchsia-500/0 opacity-0 transition-opacity duration-300 group-hover:from-indigo-500/5 group-hover:to-fuchsia-500/5 group-hover:opacity-100" />
      <CardContent className="relative p-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</span>
          <div className={`w-8 h-8 rounded-lg ${color} flex items-center justify-center transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3`}>
            <Icon className="w-4 h-4" />
          </div>
        </div>
        <div className="text-2xl font-bold text-slate-900 dark:text-slate-100">{value}</div>
        {goto && <div className="mt-1 text-[10px] font-medium text-indigo-500 dark:text-indigo-400 opacity-0 transition-opacity duration-300 group-hover:opacity-100">View details →</div>}
      </CardContent>
    </Card>
  );
}

function WelcomeHero({ user, subtitle, setView }) {
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const today = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
  const firstName = (user.name || '').split(' ')[0] || 'there';
  return (
    <div className="animate-fade-up relative overflow-hidden rounded-2xl border border-indigo-300/40 dark:border-indigo-900/60 bg-gradient-to-br from-indigo-600 via-violet-600 to-indigo-800 p-5 sm:p-6 text-white shadow-xl shadow-indigo-500/20">
      <div className="pointer-events-none absolute -right-12 -top-20 h-56 w-56 rounded-full bg-white/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 right-28 h-48 w-48 rounded-full bg-fuchsia-400/25 blur-3xl" />
      <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/70">{today}</div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">{greeting}, {firstName}</h1>
          <p className="mt-1 max-w-xl text-sm text-white/80">{subtitle}</p>
        </div>
        {user.role === 'admin' && (
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => setView('organisations')} className="bg-white/15 text-white border border-white/25 hover:bg-white/25 backdrop-blur-sm">
              <Building2 className="w-3.5 h-3.5 mr-1.5" /> Organisations
            </Button>
            <Button size="sm" onClick={() => setView('users')} className="bg-white/15 text-white border border-white/25 hover:bg-white/25 backdrop-blur-sm">
              <Users className="w-3.5 h-3.5 mr-1.5" /> Staff
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

function RecentTasksList({ tasks, setView }) {
  if (!tasks?.length) return <div className="text-sm text-slate-500">No tasks yet.</div>;
  return (
    <ul className="space-y-2">
      {tasks.map(t => (
        <li key={t.id} onClick={() => setView && setView('tasks', { openId: t.id })} className={`flex items-center justify-between text-sm border-b dark:border-slate-800 pb-2 ${setView ? 'cursor-pointer hover:bg-slate-50 -mx-2 px-2 py-1 rounded' : ''}`}>
          <div>
            <div className={`font-medium ${setView ? 'text-indigo-600 dark:text-indigo-400 hover:underline hover:text-indigo-850 dark:hover:text-indigo-300' : ''}`}>{t.title}</div>
            <div className="text-xs text-slate-500 dark:text-slate-400">{t.category} • Due {t.dueDate ? new Date(t.dueDate).toLocaleDateString() : '-'}</div>
          </div>
          <div className="flex gap-2 items-center">
            <PriorityBadge priority={t.priority} />
            <StatusBadge status={t.status} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function PageHeader({ title, subtitle, action }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-4 mb-2">
      <div className="min-w-0">
        <div className="mb-1.5 h-1 w-9 rounded-full bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500" />
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight truncate text-slate-900 dark:text-slate-100">{title}</h1>
        {subtitle && <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>}
      </div>
      {action && <div className="flex-shrink-0">{action}</div>}
    </div>
  );
}

function StatusBadge({ status }) {
  const map = {
    'New': 'bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 dark:border dark:border-blue-900/30',
    'In Progress': 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300 dark:border dark:border-amber-900/30',
    'Converted': 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border dark:border-emerald-900/30',
    'Cancelled': 'bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-300 dark:border dark:border-red-900/30',
    'Pending': 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:border dark:border-slate-700',
    'Completed': 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border dark:border-emerald-900/30',
  };
  return <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${map[status] || 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'}`}>{status}</span>;
}

function PriorityBadge({ priority }) {
  const map = {
    Low: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:border dark:border-slate-700',
    Medium: 'bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 dark:border dark:border-blue-900/30',
    High: 'bg-orange-100 text-orange-700 dark:bg-orange-950/40 dark:text-orange-300 dark:border dark:border-orange-900/30',
    Urgent: 'bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-300 dark:border dark:border-red-900/30',
  };
  return <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${map[priority] || 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'}`}>{priority}</span>;
}

function Field({ label, children, className = '' }) {
  return (
    <div className={className}>
      <Label className="text-xs text-slate-600 mb-1.5 block">{label}</Label>
      {children}
    </div>
  );
}

function Info({ label, value }) {
  return (
    <div>
      <div className="text-xs text-slate-500">{label}</div>
      <div className="font-medium">{value}</div>
    </div>
  );
}

function Leads({ user, viewParams = {}, setView }) {
  const { call } = useApi();
  const [leads, setLeads] = useState([]);
  const [users, setUsers] = useState([]);
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState(viewParams.status || 'all');
  const [serviceFilter, setServiceFilter] = useState(viewParams.serviceType || 'all');
  const [assignedFilter, setAssignedFilter] = useState(viewParams.assignedTo || 'all');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [convertOpen, setConvertOpen] = useState(null);
  const [detail, setDetail] = useState(null);

  const [page, setPage] = useState(1);
  const [totalItems, setTotalItems] = useState(0);

  const [sortField, setSortField] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState('desc');

  function handleSort(field) {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  }

  const canCreate = true; // all roles, including staff
  function canEditLead(l) { return user.role !== 'staff' || l.assignedTo === user.id; }
  function canDeleteLead() { return user.role !== 'staff'; }

  async function load(currentPage = page) {
    try {
      let url = `leads?page=${currentPage}&limit=25`;
      if (statusFilter !== 'all') url += `&status=${statusFilter}`;
      if (serviceFilter !== 'all') url += `&serviceType=${serviceFilter}`;
      if (assignedFilter !== 'all') url += `&assignedTo=${assignedFilter}`;

      const [l, u] = await Promise.all([call(url), call('users')]);
      setLeads(l.leads || []);
      setTotalItems(l.total || 0);
      setUsers(u.users || []);

      if (viewParams.openId) {
        let f = (l.leads || []).find(x => x.id === viewParams.openId);
        if (f) {
          setDetail(f);
        } else {
          try {
            const res = await call(`leads?id=${viewParams.openId}`);
            if (res.leads && res.leads[0]) {
              setDetail(res.leads[0]);
            }
          } catch {}
        }
      }
    } catch (e) { toast.error(e.message); }
  }

  // Reset page when filters change
  useEffect(() => {
    setPage(1);
  }, [statusFilter, serviceFilter, assignedFilter]);

  // Load data when page, filters, or openId changes
  useEffect(() => {
    load(page);
  }, [page, statusFilter, serviceFilter, assignedFilter, viewParams.openId]);
  useEffect(() => {
    if (viewParams.status) setStatusFilter(viewParams.status);
    if (viewParams.serviceType) setServiceFilter(viewParams.serviceType);
    if (viewParams.assignedTo) setAssignedFilter(viewParams.assignedTo);
  }, [viewParams.status, viewParams.serviceType, viewParams.assignedTo]);

  const filtered = useMemo(() => {
    const list = leads.filter(l => {
      if (statusFilter !== 'all' && l.status !== statusFilter) return false;
      if (serviceFilter !== 'all' && l.serviceType !== serviceFilter) return false;
      if (assignedFilter !== 'all' && l.assignedTo !== assignedFilter) return false;
      if (q && !`${l.name} ${l.company} ${l.phone} ${l.email}`.toLowerCase().includes(q.toLowerCase())) return false;
      return true;
    });

    return [...list].sort((a, b) => {
      let valA = '';
      let valB = '';

      if (sortField === 'name') {
        valA = (a.name || '').toLowerCase();
        valB = (b.name || '').toLowerCase();
      } else if (sortField === 'contact') {
        valA = (a.phone || '').toLowerCase();
        valB = (b.phone || '').toLowerCase();
      } else if (sortField === 'serviceType') {
        valA = (a.serviceType || '').toLowerCase();
        valB = (b.serviceType || '').toLowerCase();
      } else if (sortField === 'source') {
        valA = (a.source || '').toLowerCase();
        valB = (b.source || '').toLowerCase();
      } else if (sortField === 'status') {
        valA = (a.status || '').toLowerCase();
        valB = (b.status || '').toLowerCase();
      } else if (sortField === 'assignedTo') {
        const nameA = users.find(u => u.id === a.assignedTo)?.name || '';
        const nameB = users.find(u => u.id === b.assignedTo)?.name || '';
        valA = nameA.toLowerCase();
        valB = nameB.toLowerCase();
      } else if (sortField === 'followUpDate') {
        valA = a.followUpDate || '';
        valB = b.followUpDate || '';
      } else if (sortField === 'createdAt') {
        valA = a.createdAt || '';
        valB = b.createdAt || '';
      }

      if (valA < valB) return sortOrder === 'asc' ? -1 : 1;
      if (valA > valB) return sortOrder === 'asc' ? 1 : -1;
      return 0;
    });
  }, [leads, q, statusFilter, serviceFilter, assignedFilter, sortField, sortOrder, users]);

  function userName(id) { return users.find(u => u.id === id)?.name || '-'; }

  async function deleteLead(id) {
    if (!confirm('Delete this lead?')) return;
    try { await call(`leads/${id}`, { method: 'DELETE' }); toast.success('Deleted'); load(); }
    catch (e) { toast.error(e.message); }
  }

  function doExport() {
    const rows = filtered.map(l => ({
      Name: l.name, Phone: l.phone, Email: l.email, Company: l.company,
      Service: l.serviceType, Source: l.source, Status: l.status,
      AssignedTo: userName(l.assignedTo), FollowUp: l.followUpDate, CreatedAt: l.createdAt,
    }));
    exportToExcel(rows, `leads_${new Date().toISOString().slice(0, 10)}.xlsx`);
    toast.success(`Exported ${rows.length} leads`);
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Leads"
        subtitle={`${filtered.length} of ${totalItems} leads`}
        action={
          <div className="flex gap-2">
            <Button variant="outline" onClick={doExport}><FileSpreadsheet className="w-4 h-4 mr-2" />Export Excel</Button>
            {canCreate && (<Button onClick={() => { setEditing(null); setOpen(true); }}><Plus className="w-4 h-4 mr-2" />New Lead</Button>)}
          </div>
        }
      />
      <Card>
        <CardContent className="pt-4">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-2 mb-4">
            <div className="relative md:col-span-2">
              <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
              <Input placeholder="Search name, company, phone..." value={q} onChange={e => setQ(e.target.value)} className="pl-9" />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger><SelectValue placeholder="Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                {LEAD_STATUSES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={serviceFilter} onValueChange={setServiceFilter}>
              <SelectTrigger><SelectValue placeholder="Service" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All services</SelectItem>
                {SERVICE_TYPES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={assignedFilter} onValueChange={setAssignedFilter}>
              <SelectTrigger><SelectValue placeholder="Assigned" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All staff</SelectItem>
                {users.map(u => <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="cursor-pointer select-none hover:bg-slate-100/50 transition py-3" onClick={() => handleSort('name')}>
                  <div className="flex items-center gap-1">
                    Name
                    {sortField === 'name' ? (
                      sortOrder === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-indigo-600" /> : <ArrowDown className="w-3.5 h-3.5 text-indigo-600" />
                    ) : (
                      <ArrowUpDown className="w-3.5 h-3.5 text-slate-300" />
                    )}
                  </div>
                </TableHead>
                <TableHead className="cursor-pointer select-none hover:bg-slate-100/50 transition py-3" onClick={() => handleSort('contact')}>
                  <div className="flex items-center gap-1">
                    Contact
                    {sortField === 'contact' ? (
                      sortOrder === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-indigo-600" /> : <ArrowDown className="w-3.5 h-3.5 text-indigo-600" />
                    ) : (
                      <ArrowUpDown className="w-3.5 h-3.5 text-slate-300" />
                    )}
                  </div>
                </TableHead>
                <TableHead className="cursor-pointer select-none hover:bg-slate-100/50 transition py-3" onClick={() => handleSort('serviceType')}>
                  <div className="flex items-center gap-1">
                    Service
                    {sortField === 'serviceType' ? (
                      sortOrder === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-indigo-600" /> : <ArrowDown className="w-3.5 h-3.5 text-indigo-600" />
                    ) : (
                      <ArrowUpDown className="w-3.5 h-3.5 text-slate-300" />
                    )}
                  </div>
                </TableHead>
                <TableHead className="cursor-pointer select-none hover:bg-slate-100/50 transition py-3" onClick={() => handleSort('source')}>
                  <div className="flex items-center gap-1">
                    Source
                    {sortField === 'source' ? (
                      sortOrder === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-indigo-600" /> : <ArrowDown className="w-3.5 h-3.5 text-indigo-600" />
                    ) : (
                      <ArrowUpDown className="w-3.5 h-3.5 text-slate-300" />
                    )}
                  </div>
                </TableHead>
                <TableHead className="cursor-pointer select-none hover:bg-slate-100/50 transition py-3" onClick={() => handleSort('status')}>
                  <div className="flex items-center gap-1">
                    Status
                    {sortField === 'status' ? (
                      sortOrder === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-indigo-600" /> : <ArrowDown className="w-3.5 h-3.5 text-indigo-600" />
                    ) : (
                      <ArrowUpDown className="w-3.5 h-3.5 text-slate-300" />
                    )}
                  </div>
                </TableHead>
                <TableHead className="cursor-pointer select-none hover:bg-slate-100/50 transition py-3" onClick={() => handleSort('assignedTo')}>
                  <div className="flex items-center gap-1">
                    Assigned
                    {sortField === 'assignedTo' ? (
                      sortOrder === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-indigo-600" /> : <ArrowDown className="w-3.5 h-3.5 text-indigo-600" />
                    ) : (
                      <ArrowUpDown className="w-3.5 h-3.5 text-slate-300" />
                    )}
                  </div>
                </TableHead>
                <TableHead className="cursor-pointer select-none hover:bg-slate-100/50 transition py-3" onClick={() => handleSort('followUpDate')}>
                  <div className="flex items-center gap-1">
                    Follow-up
                    {sortField === 'followUpDate' ? (
                      sortOrder === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-indigo-600" /> : <ArrowDown className="w-3.5 h-3.5 text-indigo-600" />
                    ) : (
                      <ArrowUpDown className="w-3.5 h-3.5 text-slate-300" />
                    )}
                  </div>
                </TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map(l => (
                <TableRow key={l.id} className="hover:bg-slate-50">
                  <TableCell>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <button onClick={() => setDetail(l)} className="font-medium text-indigo-600 hover:underline text-left">{l.name}</button>
                      {(l.notes?.length > 0) && (
                        <button
                          onClick={() => setDetail(l)}
                          title={`${l.notes.length} note${l.notes.length === 1 ? '' : 's'}`}
                          className="inline-flex items-center gap-0.5 text-[11px] text-slate-500 hover:text-indigo-600 bg-slate-100 hover:bg-indigo-50 rounded-full px-1.5 py-0.5 transition"
                        >
                          <MessageSquare className="w-3 h-3" />
                          <span className="leading-none">{l.notes.length}</span>
                        </button>
                      )}
                    </div>
                    {l.company && <div className="text-xs text-slate-500">{l.company}</div>}
                  </TableCell>
                  <TableCell className="text-sm">
                    <div>{l.phone}</div>
                    {l.email && <div className="text-xs text-slate-500">{l.email}</div>}
                  </TableCell>
                  <TableCell><Badge variant="outline">{l.serviceType}</Badge></TableCell>
                  <TableCell><span className="text-sm text-slate-600">{l.source}</span></TableCell>
                  <TableCell><StatusBadge status={l.status} /></TableCell>
                  <TableCell className="text-sm">{userName(l.assignedTo)}</TableCell>
                  <TableCell className="text-sm">{l.followUpDate ? new Date(l.followUpDate).toLocaleDateString() : '-'}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex gap-1 justify-end">
                      {canEditLead(l) && l.status !== 'Converted' && user.role !== 'staff' && (
                        <Button size="sm" variant="ghost" onClick={() => setConvertOpen(l)} title="Convert to task"><ArrowRight className="w-4 h-4" /></Button>
                      )}
                      {canEditLead(l) && (<Button size="sm" variant="ghost" onClick={() => { setEditing(l); setOpen(true); }}><Edit className="w-4 h-4" /></Button>)}
                      {canDeleteLead() && (<Button size="sm" variant="ghost" onClick={() => deleteLead(l.id)}><Trash2 className="w-4 h-4 text-red-500" /></Button>)}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {!filtered.length && (
                <TableRow><TableCell colSpan={8} className="text-center text-slate-500 py-8">No leads found.</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
          <Pagination
            currentPage={page}
            totalItems={totalItems}
            limit={25}
            onPageChange={(p) => setPage(p)}
            className="-mx-6 -mb-6 mt-4 border-t"
          />
        </CardContent>
      </Card>

      {open && (<LeadForm users={users} initial={editing} currentUser={user} onClose={() => setOpen(false)} onSaved={() => { setOpen(false); load(); }} />)}
      {convertOpen && (<ConvertLeadDialog lead={convertOpen} users={users} onClose={() => setConvertOpen(null)} onDone={() => { setConvertOpen(null); load(); }} />)}
      {detail && (<LeadDetail lead={detail} users={users} onClose={() => { setDetail(null); setView('leads', {}); }} onChanged={async () => { const d = await call(`leads?id=${detail.id}`); const f = d.leads?.[0] || d.data?.[0]; if (f) setDetail(f); load(); }} canEdit={canEditLead(detail)} />)}
    </div>
  );
}

function LeadForm({ users, initial, onClose, onSaved, currentUser }) {
  const { call } = useApi();
  const [f, setF] = useState(initial || {
    name: '', phone: '', email: '', company: '',
    serviceType: 'GST', source: 'Referral', status: 'New',
    assignedTo: currentUser?.id || '', followUpDate: '',
  });
  const [saving, setSaving] = useState(false);

  async function submit(e) {
    e.preventDefault(); setSaving(true);
    try {
      if (initial) { await call(`leads/${initial.id}`, { method: 'PUT', body: f }); toast.success('Lead updated'); }
      else { await call('leads', { method: 'POST', body: f }); toast.success('Lead created'); }
      onSaved();
    } catch (e) { toast.error(e.message); } finally { setSaving(false); }
  }
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-2xl w-[95vw] max-h-[90vh] overflow-y-auto p-4 sm:p-6">
        <DialogHeader><DialogTitle>{initial ? 'Edit Lead' : 'New Lead'}</DialogTitle></DialogHeader>
        <form onSubmit={submit} className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Field label="Client Name *"><Input value={f.name} onChange={e => setF({ ...f, name: e.target.value })} required /></Field>
          <Field label="Phone *"><Input value={f.phone} onChange={e => setF({ ...f, phone: e.target.value })} required /></Field>
          <Field label="Email"><Input type="email" value={f.email} onChange={e => setF({ ...f, email: e.target.value })} /></Field>
          <Field label="Company"><Input value={f.company} onChange={e => setF({ ...f, company: e.target.value })} /></Field>
          <Field label="Service Type">
            <Select value={f.serviceType} onValueChange={v => setF({ ...f, serviceType: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{SERVICE_TYPES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
          <Field label="Source">
            <Select value={f.source} onValueChange={v => setF({ ...f, source: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{LEAD_SOURCES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
          <Field label="Status">
            <Select value={f.status} onValueChange={v => setF({ ...f, status: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{LEAD_STATUSES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
          <Field label="Assigned To">
            <Select value={f.assignedTo || 'none'} onValueChange={v => setF({ ...f, assignedTo: v === 'none' ? '' : v })}>
              <SelectTrigger><SelectValue placeholder="Unassigned" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Unassigned</SelectItem>
                {users.map(u => (
                  <SelectItem key={u.id} value={u.id}>
                    {u.name}{u.id === currentUser?.id ? ' (you)' : ''} ({u.role})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Follow-up Date" className="md:col-span-2">
            <Input type="date" value={f.followUpDate ? f.followUpDate.slice(0, 10) : ''} onChange={e => setF({ ...f, followUpDate: e.target.value })} />
          </Field>
          <DialogFooter className="md:col-span-2">
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save Lead'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ConvertLeadDialog({ lead, users, onClose, onDone }) {
  const { call } = useApi();
  const [f, setF] = useState({
    title: `${lead.serviceType} work for ${lead.name}`,
    description: '',
    category: lead.serviceType,
    priority: 'Medium',
    dueDate: '',
    assignedTo: lead.assignedTo || '',
  });
  const [saving, setSaving] = useState(false);
  async function submit(e) {
    e.preventDefault(); setSaving(true);
    try {
      await call('leads/convert', { method: 'POST', body: { leadId: lead.id, ...f } });
      toast.success('Lead converted to task');
      onDone();
    } catch (e) { toast.error(e.message); } finally { setSaving(false); }
  }
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Convert Lead → Task</DialogTitle>
          <DialogDescription>Create work item for <strong>{lead.name}</strong></DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <Field label="Task Title *"><Input value={f.title} onChange={e => setF({ ...f, title: e.target.value })} required /></Field>
          <Field label="Description"><Textarea value={f.description} onChange={e => setF({ ...f, description: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Category">
              <Select value={f.category} onValueChange={v => setF({ ...f, category: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{TASK_CATEGORIES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            <Field label="Priority">
              <Select value={f.priority} onValueChange={v => setF({ ...f, priority: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{PRIORITIES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            <Field label="Due Date"><Input type="date" value={f.dueDate} onChange={e => setF({ ...f, dueDate: e.target.value })} /></Field>
            <Field label="Assign To">
              <Select value={f.assignedTo || 'none'} onValueChange={v => setF({ ...f, assignedTo: v === 'none' ? '' : v })}>
                <SelectTrigger><SelectValue placeholder="Unassigned" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Unassigned</SelectItem>
                  {users.map(u => <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </Field>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Converting...' : 'Convert to Task'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function LeadDetail({ lead, users, onClose, onChanged, canEdit }) {
  const { call } = useApi();
  const [note, setNote] = useState('');
  function userName(id) { return users.find(u => u.id === id)?.name || '-'; }
  async function addNote() {
    if (!note.trim()) return;
    try { await call(`leads/${lead.id}/notes`, { method: 'PUT', body: { note } }); setNote(''); toast.success('Note added'); onChanged(); }
    catch (e) { toast.error(e.message); }
  }
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-2xl w-[95vw] max-h-[90vh] overflow-y-auto p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">{lead.name} <StatusBadge status={lead.status} /></DialogTitle>
          <DialogDescription>{lead.company || 'Individual client'} • {lead.phone} {lead.email ? `• ${lead.email}` : ''}</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3 text-sm">
          <Info label="Service" value={lead.serviceType} />
          <Info label="Source" value={lead.source} />
          <Info label="Assigned To" value={userName(lead.assignedTo)} />
          <Info label="Follow-up" value={lead.followUpDate ? new Date(lead.followUpDate).toLocaleDateString() : '-'} />
          <Info label="Created" value={new Date(lead.createdAt).toLocaleString()} />
          <Info label="Updated" value={new Date(lead.updatedAt).toLocaleString()} />
        </div>
        <Separator />
        <div>
          <div className="font-semibold mb-2">Follow-up Notes</div>
          <ScrollArea className="h-48 border rounded-md p-2">
            {(lead.notes || []).length === 0 && <div className="text-sm text-slate-500">No notes yet.</div>}
            {(lead.notes || []).map(n => (
              <div key={n.id} className="text-sm border-b pb-2 mb-2">
                <div>{n.text}</div>
                <div className="text-xs text-slate-500">{n.by} • {new Date(n.at).toLocaleString()}</div>
              </div>
            ))}
          </ScrollArea>
          {canEdit && (
            <div className="flex gap-2 mt-2">
              <Input value={note} onChange={e => setNote(e.target.value)} placeholder="Add follow-up note..." />
              <Button onClick={addNote}>Add</Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Tasks({ user, viewParams = {}, setView }) {
  const { call } = useApi();
  const [tasks, setTasks] = useState([]);
  const [users, setUsers] = useState([]);
  const [q, setQ] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [statusFilter, setStatusFilter] = useState(viewParams.status || 'all');
  const [priorityFilter, setPriorityFilter] = useState(viewParams.priority || 'all');
  const [categoryFilter, setCategoryFilter] = useState(viewParams.category || 'all');
  const [assignedFilter, setAssignedFilter] = useState(viewParams.assignedTo || 'all');
  const [discussionFilter, setDiscussionFilter] = useState(viewParams.discussion || 'all');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [detail, setDetail] = useState(null);

  const [page, setPage] = useState(1);
  const [totalItems, setTotalItems] = useState(0);

  const [sortField, setSortField] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState('desc');

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedQ(q);
    }, 300);
    return () => clearTimeout(handler);
  }, [q]);

  function handleSort(field) {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  }

  const canCreate = true; // All roles can create tasks (staff auto-assigns to self)
  const canEditAny = user.role !== 'staff'; // Only managers/admins can edit any task fully
  function canEditTask(t) {
    if (canEditAny) return true;
    if (!t) return false;
    // Staff can edit tasks where they are an assignee, milestone assignee, or creator
    const ids = (t.assignees && t.assignees.length) ? t.assignees : (t.assignedTo ? [t.assignedTo] : []);
    const milestoneIds = Array.isArray(t.milestones) ? t.milestones.flatMap(m => (m.assignees && m.assignees.length ? m.assignees : (m.assignedTo ? [m.assignedTo] : []))) : [];
    return ids.includes(user.id) || milestoneIds.includes(user.id) || t.createdBy === user.id;
  }
  function canDeleteTask() { return canEditAny; }

  async function load(currentPage = page) {
    try {
      let url = `tasks?page=${currentPage}&limit=25`;
      if (statusFilter !== 'all') url += `&status=${statusFilter}`;
      if (priorityFilter !== 'all') url += `&priority=${priorityFilter}`;
      if (categoryFilter !== 'all') url += `&category=${categoryFilter}`;
      if (assignedFilter !== 'all') url += `&assignedTo=${assignedFilter}`;
      if (discussionFilter !== 'all') url += `&discussion=${discussionFilter}`;
      if (debouncedQ && debouncedQ.trim()) url += `&q=${encodeURIComponent(debouncedQ.trim())}`;

      const [t, u] = await Promise.all([call(url), call('users')]);
      setTasks(t.tasks || []);
      setTotalItems(t.total || 0);
      setUsers(u.users || []);

      if (viewParams.openId) {
        let f = (t.tasks || []).find(x => x.id === viewParams.openId);
        if (f) {
          setDetail(f);
        } else {
          try {
            const res = await call(`tasks?id=${viewParams.openId}`);
            if (res.tasks && res.tasks[0]) {
              setDetail(res.tasks[0]);
            }
          } catch {}
        }
      }
    } catch (e) { toast.error(e.message); }
  }

  // Reset page when filters change
  useEffect(() => {
    setPage(1);
  }, [statusFilter, priorityFilter, categoryFilter, assignedFilter, discussionFilter, debouncedQ]);

  // Load data when page, filters, or openId changes
  useEffect(() => {
    load(page);
  }, [page, statusFilter, priorityFilter, categoryFilter, assignedFilter, discussionFilter, debouncedQ, viewParams.openId]);
  useEffect(() => {
    if (viewParams.status) setStatusFilter(viewParams.status);
    if (viewParams.priority) setPriorityFilter(viewParams.priority);
    if (viewParams.category) setCategoryFilter(viewParams.category);
    if (viewParams.assignedTo) setAssignedFilter(viewParams.assignedTo);
    if (viewParams.discussion) setDiscussionFilter(viewParams.discussion);
  }, [viewParams.status, viewParams.priority, viewParams.category, viewParams.assignedTo, viewParams.discussion]);

  const [expandedMilestones, setExpandedMilestones] = useState({});

  function userName(id) {
    if (!id) return '-';
    const u = (users || []).find(x => x && x.id === id);
    return u ? u.name : id;
  }
  function isOverdue(t) {
    if (!t || t.status === 'Completed' || !t.dueDate) return false;
    const d = new Date(t.dueDate);
    if (isNaN(d.getTime())) return false;
    return d < new Date(new Date().setHours(0,0,0,0));
  }
  const filtered = useMemo(() => {
    const today = new Date(); today.setHours(0,0,0,0);
    const list = (tasks || []).filter(t => {
      if (!t) return false;
      if (statusFilter === 'overdue') {
        if (t.status === 'Completed') return false;
        if (!t.dueDate) return false;
        const d = new Date(t.dueDate);
        if (isNaN(d.getTime()) || d >= today) return false;
      } else if (statusFilter === 'action') {
        if (t.status === 'Completed') return false;
      } else if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
      if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
      if (assignedFilter !== 'all') {
        const isDirect = t.assignedTo === assignedFilter || (Array.isArray(t.assignees) && t.assignees.includes(assignedFilter));
        const isMilestone = Array.isArray(t.milestones) && t.milestones.some(m => m.assignedTo === assignedFilter || (Array.isArray(m.assignees) && m.assignees.includes(assignedFilter)));
        if (!isDirect && !isMilestone) return false;
      }
      if (discussionFilter === 'me') {
        const directDisc = t.needsDiscussion && t.discussionWith === user?.id;
        const milestoneDisc = Array.isArray(t.milestones) && t.milestones.some(m => m.needsDiscussion && m.discussionWith === user?.id);
        if (!directDisc && !milestoneDisc) return false;
      } else if (discussionFilter === 'mine') {
        const directDisc = t.needsDiscussion && (t.discussionRaisedBy === user?.id || t.assignedTo === user?.id);
        const milestoneDisc = Array.isArray(t.milestones) && t.milestones.some(m => m.needsDiscussion && (m.discussionRaisedBy === user?.id || m.assignedTo === user?.id));
        if (!directDisc && !milestoneDisc) return false;
      } else if (discussionFilter === 'any') {
        const directDisc = !!t.needsDiscussion;
        const milestoneDisc = Array.isArray(t.milestones) && t.milestones.some(m => m.needsDiscussion);
        if (!directDisc && !milestoneDisc) return false;
      }
      if (debouncedQ && !`${t.title || ''} ${t.description || ''} ${t.clientName || ''} ${(t.milestones || []).map(m => m.title).join(' ')}`.toLowerCase().includes(debouncedQ.toLowerCase())) return false;
      return true;
    });

    const priorityOrder = { 'High': 1, 'Medium': 2, 'Low': 3, 'Urgent': 0 };

    return [...list].sort((a, b) => {
      let valA = '';
      let valB = '';

      if (sortField === 'title') {
        valA = (a.title || '').toLowerCase();
        valB = (b.title || '').toLowerCase();
      } else if (sortField === 'category') {
        valA = (a.category || '').toLowerCase();
        valB = (b.category || '').toLowerCase();
      } else if (sortField === 'priority') {
        const orderA = priorityOrder[a.priority] !== undefined ? priorityOrder[a.priority] : 4;
        const orderB = priorityOrder[b.priority] !== undefined ? priorityOrder[b.priority] : 4;
        return sortOrder === 'asc' ? orderA - orderB : orderB - orderA;
      } else if (sortField === 'status') {
        valA = (a.status || '').toLowerCase();
        valB = (b.status || '').toLowerCase();
      } else if (sortField === 'dueDate') {
        valA = a.dueDate || '9999-99-99';
        valB = b.dueDate || '9999-99-99';
      } else if (sortField === 'assignedTo') {
        const nameA = userName(a.assignedTo) || '';
        const nameB = userName(b.assignedTo) || '';
        valA = nameA.toLowerCase();
        valB = nameB.toLowerCase();
      } else if (sortField === 'createdAt') {
        valA = a.createdAt || '';
        valB = b.createdAt || '';
      }

      if (valA < valB) return sortOrder === 'asc' ? -1 : 1;
      if (valA > valB) return sortOrder === 'asc' ? 1 : -1;
      return 0;
    });
  }, [tasks, debouncedQ, statusFilter, priorityFilter, categoryFilter, assignedFilter, discussionFilter, sortField, sortOrder, users, user?.id]);

  async function deleteTask(id) {
    if (!confirm('Delete task?')) return;
    try { await call(`tasks/${id}`, { method: 'DELETE' }); toast.success('Deleted'); load(); }
    catch (e) { toast.error(e.message); }
  }
  async function quickStatus(t, status) {
    try { await call(`tasks/${t.id}`, { method: 'PUT', body: { status } }); load(); toast.success(`Marked ${status}`); }
    catch (e) { toast.error(e.message); }
  }
  async function quickToggleMilestone(task, milestoneId, completed) {
    try {
      const updatedMilestones = (task.milestones || []).map(m => {
        if (m.id === milestoneId) {
          return { ...m, completed, status: completed ? 'Completed' : 'Pending' };
        }
        return m;
      });
      await call(`tasks/${task.id}`, { method: 'PUT', body: { milestones: updatedMilestones } });
      toast.success(completed ? 'Milestone ticked off' : 'Milestone pending');
      load();
    } catch (e) {
      toast.error(e.message);
    }
  }
  async function quickConvertToBigger(task) {
    try {
      const initialMilestone = {
        id: (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : `m_${Date.now()}`,
        title: `${task.title} - Phase 1`,
        description: '',
        dueDate: task.dueDate || '',
        assignedTo: task.assignedTo || (task.assignees?.[0]) || user?.id || '',
        assignees: task.assignees || (task.assignedTo ? [task.assignedTo] : []),
        completed: false,
        status: 'Pending',
        needsDiscussion: false,
        discussionWith: ''
      };
      await call(`tasks/${task.id}`, {
        method: 'PUT',
        body: {
          isBiggerTask: true,
          milestones: (task.milestones && task.milestones.length > 0) ? task.milestones : [initialMilestone]
        }
      });
      toast.success('Task converted to Bigger Task with Milestones!');
      load();
    } catch (e) {
      toast.error(e.message);
    }
  }
  function doExport() {
    const rows = filtered.map(t => ({
      Title: t.title, Category: t.category, Priority: t.priority, Status: t.status,
      Type: t.isBiggerTask ? 'Bigger Task (Project)' : 'Normal Task',
      MilestonesCount: (t.milestones || []).length,
      CompletedMilestones: (t.milestones || []).filter(m => m.completed).length,
      DueDate: t.dueDate, AssignedTo: userName(t.assignedTo), Client: t.clientName || '',
      Description: t.description, CreatedAt: t.createdAt,
    }));
    exportToExcel(rows, `tasks_${new Date().toISOString().slice(0, 10)}.xlsx`);
    toast.success(`Exported ${rows.length} tasks`);
  }

  const activeFilterCount =
    (statusFilter !== 'all' ? 1 : 0) +
    (priorityFilter !== 'all' ? 1 : 0) +
    (categoryFilter !== 'all' ? 1 : 0) +
    (assignedFilter !== 'all' ? 1 : 0) +
    (discussionFilter !== 'all' ? 1 : 0) +
    (q && q.trim() !== '' ? 1 : 0);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Tasks"
        subtitle={`${filtered.length} of ${totalItems} tasks`}
        action={
          <div className="flex gap-2">
            <Button variant="outline" onClick={doExport}><FileSpreadsheet className="w-4 h-4 mr-2" />Export Excel</Button>
            {canCreate && (<Button onClick={() => { setEditing(null); setOpen(true); }}><Plus className="w-4 h-4 mr-2" />New Task</Button>)}
          </div>
        }
      />
      <Card>
        <CardContent className="pt-4 p-3 sm:p-6">
          {/* Desktop Filter Bar */}
          <div className="hidden md:grid grid-cols-6 gap-2 mb-4">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
              <Input placeholder="Search tasks & milestones..." value={q} onChange={e => setQ(e.target.value)} className="pl-9" />
            </div>
            <Select value={statusFilter || 'all'} onValueChange={setStatusFilter}>
              <SelectTrigger><SelectValue placeholder="Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="action">✨ Action Required (not completed)</SelectItem>
                {TASK_STATUSES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                <SelectItem value="overdue">Overdue</SelectItem>
              </SelectContent>
            </Select>
            <Select value={priorityFilter || 'all'} onValueChange={setPriorityFilter}>
              <SelectTrigger><SelectValue placeholder="Priority" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All priorities</SelectItem>
                {PRIORITIES.map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={categoryFilter || 'all'} onValueChange={setCategoryFilter}>
              <SelectTrigger><SelectValue placeholder="Category" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All categories</SelectItem>
                {TASK_CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={assignedFilter || 'all'} onValueChange={setAssignedFilter}>
              <SelectTrigger><SelectValue placeholder="Assigned" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All staff</SelectItem>
                {(users || []).filter(u => u && u.id).map(u => <SelectItem key={u.id} value={u.id}>{u.name || u.id}</SelectItem>)}
                {assignedFilter && assignedFilter !== 'all' && !(users || []).some(u => u && u.id === assignedFilter) && (
                  <SelectItem value={assignedFilter}>{userName(assignedFilter)}</SelectItem>
                )}
              </SelectContent>
            </Select>
            <Select value={discussionFilter || 'all'} onValueChange={setDiscussionFilter}>
              <SelectTrigger><SelectValue placeholder="Discussion" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All tasks</SelectItem>
                <SelectItem value="me">🗣️ Awaiting my input</SelectItem>
                <SelectItem value="mine">🗣️ My discussions</SelectItem>
                <SelectItem value="any">🗣️ Any discussion needed</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Mobile Filter Header & Quick Chips */}
          <div className="block md:hidden mb-4 space-y-2">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                <Input placeholder="Search tasks..." value={q} onChange={e => setQ(e.target.value)} className="pl-9 h-10 text-sm" />
              </div>
              <Button
                variant={activeFilterCount > 0 ? "default" : "outline"}
                size="sm"
                onClick={() => setMobileFiltersOpen(!mobileFiltersOpen)}
                className="h-10 px-3 flex items-center gap-1.5 shrink-0"
              >
                <Filter className="w-4 h-4" />
                <span className="text-xs font-medium">Filters</span>
                {activeFilterCount > 0 && (
                  <span className="bg-white text-indigo-700 dark:bg-indigo-600 dark:text-white rounded-full w-5 h-5 flex items-center justify-center text-[10px] font-bold">
                    {activeFilterCount}
                  </span>
                )}
              </Button>
            </div>

            {/* Mobile Quick Chips Scroll Bar */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs no-scrollbar">
              <button
                onClick={() => { setStatusFilter('all'); setPriorityFilter('all'); setCategoryFilter('all'); setAssignedFilter('all'); setDiscussionFilter('all'); setQ(''); }}
                className={`px-3 py-1.5 rounded-full whitespace-nowrap font-medium transition ${activeFilterCount === 0 ? 'bg-indigo-600 text-white shadow-xs' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}`}
              >
                All ({tasks.length})
              </button>
              <button
                onClick={() => setStatusFilter(statusFilter === 'action' ? 'all' : 'action')}
                className={`px-3 py-1.5 rounded-full whitespace-nowrap font-medium transition ${statusFilter === 'action' ? 'bg-indigo-600 text-white shadow-xs' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}`}
              >
                ✨ Action Required
              </button>
              <button
                onClick={() => setStatusFilter(statusFilter === 'overdue' ? 'all' : 'overdue')}
                className={`px-3 py-1.5 rounded-full whitespace-nowrap font-medium transition ${statusFilter === 'overdue' ? 'bg-red-600 text-white shadow-xs' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}`}
              >
                🔴 Overdue
              </button>
              <button
                onClick={() => setDiscussionFilter(discussionFilter === 'me' ? 'all' : 'me')}
                className={`px-3 py-1.5 rounded-full whitespace-nowrap font-medium transition ${discussionFilter === 'me' ? 'bg-amber-600 text-white shadow-xs' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}`}
              >
                🗣️ Awaiting Me
              </button>
            </div>

            {/* Mobile Collapsible Filters Sheet */}
            {mobileFiltersOpen && (
              <div className="p-3 bg-slate-50 dark:bg-slate-900/90 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3 mt-2 animate-in fade-in slide-in-from-top-2 duration-150">
                <div className="flex items-center justify-between font-semibold text-xs text-slate-700 dark:text-slate-300 pb-2 border-b border-slate-200 dark:border-slate-800">
                  <span>Filter Options</span>
                  <button
                    onClick={() => { setStatusFilter('all'); setPriorityFilter('all'); setCategoryFilter('all'); setAssignedFilter('all'); setDiscussionFilter('all'); setQ(''); }}
                    className="text-indigo-600 dark:text-indigo-400 hover:underline font-normal"
                  >
                    Reset All
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <label className="text-[11px] font-medium text-slate-500 mb-1 block">Status</label>
                    <Select value={statusFilter || 'all'} onValueChange={setStatusFilter}>
                      <SelectTrigger className="h-9 text-xs"><SelectValue placeholder="Status" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All</SelectItem>
                        <SelectItem value="action">✨ Action Required</SelectItem>
                        {TASK_STATUSES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                        <SelectItem value="overdue">Overdue</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="text-[11px] font-medium text-slate-500 mb-1 block">Priority</label>
                    <Select value={priorityFilter || 'all'} onValueChange={setPriorityFilter}>
                      <SelectTrigger className="h-9 text-xs"><SelectValue placeholder="Priority" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All priorities</SelectItem>
                        {PRIORITIES.map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="text-[11px] font-medium text-slate-500 mb-1 block">Category</label>
                    <Select value={categoryFilter || 'all'} onValueChange={setCategoryFilter}>
                      <SelectTrigger className="h-9 text-xs"><SelectValue placeholder="Category" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All categories</SelectItem>
                        {TASK_CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="text-[11px] font-medium text-slate-500 mb-1 block">Assigned Staff</label>
                    <Select value={assignedFilter || 'all'} onValueChange={setAssignedFilter}>
                      <SelectTrigger className="h-9 text-xs"><SelectValue placeholder="Assigned" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All staff</SelectItem>
                        {(users || []).filter(u => u && u.id).map(u => <SelectItem key={u.id} value={u.id}>{u.name || u.id}</SelectItem>)}
                        {assignedFilter && assignedFilter !== 'all' && !(users || []).some(u => u && u.id === assignedFilter) && (
                          <SelectItem value={assignedFilter}>{userName(assignedFilter)}</SelectItem>
                        )}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="col-span-2">
                    <label className="text-[11px] font-medium text-slate-500 mb-1 block">Discussion Status</label>
                    <Select value={discussionFilter || 'all'} onValueChange={setDiscussionFilter}>
                      <SelectTrigger className="h-9 text-xs"><SelectValue placeholder="Discussion" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All tasks</SelectItem>
                        <SelectItem value="me">🗣️ Awaiting my input</SelectItem>
                        <SelectItem value="mine">🗣️ My discussions</SelectItem>
                        <SelectItem value="any">🗣️ Any discussion needed</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Handcrafted Mobile Card View (block md:hidden) */}
          <div className="block md:hidden space-y-3">
            {filtered.map(t => {
              const milestones = t.milestones || [];
              const hasMilestones = t.isBiggerTask || milestones.length > 0;
              const completedMilestones = milestones.filter(m => m.completed).length;
              const isExpanded = !!expandedMilestones[t.id];
              const milestoneDiscussionCount = milestones.filter(m => m.needsDiscussion).length;

              return (
                <div
                  key={t.id}
                  className={`p-4 rounded-xl border transition-all duration-200 shadow-xs bg-white dark:bg-slate-900 ${
                    isOverdue(t)
                      ? 'border-red-300 dark:border-red-900/60 bg-red-50/20 dark:bg-red-950/20'
                      : 'border-slate-200/90 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  {/* Title & Status */}
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="flex-1">
                      <button
                        onClick={() => setDetail(t)}
                        className="text-left font-semibold text-slate-900 dark:text-slate-100 text-sm hover:text-indigo-600 dark:hover:text-indigo-400 transition leading-snug flex items-center gap-1.5 flex-wrap"
                      >
                        {t.title}
                        {hasMilestones && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/80 dark:text-indigo-300 px-2 py-0.5 rounded-md border border-indigo-200/60 dark:border-indigo-800/60">
                            <Layers className="w-3 h-3" />
                            Project ({completedMilestones}/{milestones.length})
                          </span>
                        )}
                      </button>
                    </div>
                    <div className="shrink-0">
                      <StatusBadge status={t.status} />
                    </div>
                  </div>

                  {/* Sub-info Badges */}
                  <div className="flex items-center gap-1.5 flex-wrap text-xs mb-2.5">
                    <Badge variant="outline" className="text-[11px] font-medium bg-slate-50 dark:bg-slate-800/80">{t.category}</Badge>
                    <PriorityBadge priority={t.priority} />
                    {t.clientName && (
                      <span className="text-slate-500 dark:text-slate-400 text-[11px] font-medium truncate max-w-[150px]">
                        👤 {t.clientName}
                      </span>
                    )}
                    {t.comments?.length > 0 && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 rounded-full px-2 py-0.5">
                        <MessageSquare className="w-3 h-3 text-indigo-500" />
                        {t.comments.length}
                      </span>
                    )}
                  </div>

                  {/* Bigger Task Milestone Progress Bar (Mobile) */}
                  {hasMilestones && milestones.length > 0 && (
                    <div className="mb-2.5 p-2 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200/70 dark:border-slate-800">
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="font-medium text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                          <Milestone className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                          Milestones: {completedMilestones} of {milestones.length} done
                        </span>
                        <button
                          onClick={() => setExpandedMilestones({ ...expandedMilestones, [t.id]: !isExpanded })}
                          className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-0.5"
                        >
                          {isExpanded ? 'Hide' : 'View / Tick'} {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                        </button>
                      </div>
                      <div className="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden">
                        <div
                          className="bg-indigo-600 dark:bg-indigo-500 h-full rounded-full transition-all duration-300"
                          style={{ width: `${milestones.length > 0 ? (completedMilestones / milestones.length) * 100 : 0}%` }}
                        />
                      </div>

                      {/* Expandable Milestones Quick Checklist */}
                      {isExpanded && (
                        <div className="mt-2.5 pt-2 border-t border-slate-200/80 dark:border-slate-700/80 space-y-2 animate-in fade-in duration-150">
                          {milestones.map((m, idx) => (
                            <div key={m.id || idx} className="flex items-start gap-2 text-xs bg-white dark:bg-slate-900 p-2 rounded-md border border-slate-200/60 dark:border-slate-800">
                              <input
                                type="checkbox"
                                checked={!!m.completed}
                                onChange={(e) => quickToggleMilestone(t, m.id, e.target.checked)}
                                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                              />
                              <div className="flex-1 min-w-0">
                                <div className={`font-medium ${m.completed ? 'line-through text-slate-400 dark:text-slate-500' : 'text-slate-800 dark:text-slate-200'}`}>
                                  {m.title}
                                </div>
                                <div className="flex items-center gap-2 mt-0.5 text-[10px] text-slate-500 flex-wrap">
                                  {m.dueDate && <span>📅 {new Date(m.dueDate).toLocaleDateString()}</span>}
                                  {m.assignedTo && <span>👤 {userName(m.assignedTo)}</span>}
                                  {m.needsDiscussion && (
                                    <span className="text-amber-700 dark:text-amber-400 font-semibold bg-amber-50 dark:bg-amber-950/60 px-1 rounded">
                                      🗣️ Discuss with {userName(m.discussionWith)}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Discussion Notice */}
                  {(t.needsDiscussion || milestoneDiscussionCount > 0) && (
                    <div className="text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-900/50 p-2 rounded-lg flex items-center justify-between mb-2.5">
                      <span className="flex items-center gap-1.5 font-medium">
                        🗣️ Discussion: {t.needsDiscussion ? userName(t.discussionWith) : `${milestoneDiscussionCount} milestone(s)`}
                      </span>
                      <button
                        onClick={() => setDetail(t)}
                        className="text-[11px] font-semibold text-amber-700 dark:text-amber-400 underline hover:text-amber-900"
                      >
                        View
                      </button>
                    </div>
                  )}

                  {/* Meta info (Due date & Assigned staff) */}
                  <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800/80 grid grid-cols-2 gap-2 text-xs text-slate-500 dark:text-slate-400 mb-2.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className={`truncate ${isOverdue(t) ? 'text-red-600 dark:text-red-400 font-bold' : ''}`}>
                        {t.dueDate ? new Date(t.dueDate).toLocaleDateString() : 'No due date'}
                      </span>
                      {isOverdue(t) && <span className="text-[10px] text-red-600 dark:text-red-400 font-bold bg-red-100 dark:bg-red-950/60 px-1 rounded shrink-0">OVERDUE</span>}
                    </div>
                    <div className="flex items-center gap-1.5 min-w-0">
                      <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">
                        {(() => {
                          const ids = (t.assignees && t.assignees.length) ? t.assignees : (t.assignedTo ? [t.assignedTo] : []);
                          if (!ids.length) return 'Unassigned';
                          const names = ids.map(userName);
                          return names[0] + (names.length > 1 ? ` (+${names.length - 1})` : '');
                        })()}
                      </span>
                    </div>
                  </div>

                  {/* Bottom Action Bar */}
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800/60 flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      {t.status !== 'Completed' ? (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 px-3 text-xs border-emerald-500/30 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 font-medium rounded-lg shrink-0"
                          onClick={() => quickStatus(t, 'Completed')}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 mr-1.5 text-emerald-600 dark:text-emerald-400" />
                          Mark Complete
                        </Button>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 font-medium bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-1 rounded-md">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Completed
                        </span>
                      )}

                      {!hasMilestones && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-8 px-2 text-[11px] text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40"
                          onClick={() => quickConvertToBigger(t)}
                          title="Convert to Bigger Task with Milestones"
                        >
                          <Layers className="w-3 h-3 mr-1" />
                          + Milestones
                        </Button>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      <Button size="sm" variant="ghost" className="h-8 w-8 p-0" onClick={() => setDetail(t)} title="View Detail">
                        <Eye className="w-4 h-4 text-slate-600 dark:text-slate-400" />
                      </Button>
                      {canEditTask(t) && (
                        <Button size="sm" variant="ghost" className="h-8 w-8 p-0" onClick={() => { setEditing(t); setOpen(true); }} title="Edit Task">
                          <Edit className="w-4 h-4 text-slate-600 dark:text-slate-400" />
                        </Button>
                      )}
                      {canDeleteTask() && (
                        <Button size="sm" variant="ghost" className="h-8 w-8 p-0 text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40" onClick={() => deleteTask(t.id)} title="Delete Task">
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
            {!filtered.length && (
              <div className="text-center text-slate-500 py-10 bg-slate-50 dark:bg-slate-900/50 rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
                <CheckSquare className="w-8 h-8 mx-auto text-slate-400 mb-2 opacity-50" />
                <p className="font-medium text-sm">No tasks found</p>
                <p className="text-xs text-slate-400 mt-0.5">Try clearing filters or search query</p>
              </div>
            )}
          </div>

          {/* Desktop Table View (hidden md:block) */}
          <div className="hidden md:block overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="cursor-pointer select-none hover:bg-slate-100/50 transition py-3" onClick={() => handleSort('title')}>
                    <div className="flex items-center gap-1">
                      Title
                      {sortField === 'title' ? (
                        sortOrder === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-indigo-600" /> : <ArrowDown className="w-3.5 h-3.5 text-indigo-600" />
                      ) : (
                        <ArrowUpDown className="w-3.5 h-3.5 text-slate-300" />
                      )}
                    </div>
                  </TableHead>
                  <TableHead className="cursor-pointer select-none hover:bg-slate-100/50 transition py-3" onClick={() => handleSort('category')}>
                    <div className="flex items-center gap-1">
                      Category
                      {sortField === 'category' ? (
                        sortOrder === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-indigo-600" /> : <ArrowDown className="w-3.5 h-3.5 text-indigo-600" />
                      ) : (
                        <ArrowUpDown className="w-3.5 h-3.5 text-slate-300" />
                      )}
                    </div>
                  </TableHead>
                  <TableHead className="cursor-pointer select-none hover:bg-slate-100/50 transition py-3" onClick={() => handleSort('priority')}>
                    <div className="flex items-center gap-1">
                      Priority
                      {sortField === 'priority' ? (
                        sortOrder === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-indigo-600" /> : <ArrowDown className="w-3.5 h-3.5 text-indigo-600" />
                      ) : (
                        <ArrowUpDown className="w-3.5 h-3.5 text-slate-300" />
                      )}
                    </div>
                  </TableHead>
                  <TableHead className="cursor-pointer select-none hover:bg-slate-100/50 transition py-3" onClick={() => handleSort('status')}>
                    <div className="flex items-center gap-1">
                      Status
                      {sortField === 'status' ? (
                        sortOrder === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-indigo-600" /> : <ArrowDown className="w-3.5 h-3.5 text-indigo-600" />
                      ) : (
                        <ArrowUpDown className="w-3.5 h-3.5 text-slate-300" />
                      )}
                    </div>
                  </TableHead>
                  <TableHead className="cursor-pointer select-none hover:bg-slate-100/50 transition py-3" onClick={() => handleSort('dueDate')}>
                    <div className="flex items-center gap-1">
                      Due
                      {sortField === 'dueDate' ? (
                        sortOrder === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-indigo-600" /> : <ArrowDown className="w-3.5 h-3.5 text-indigo-600" />
                      ) : (
                        <ArrowUpDown className="w-3.5 h-3.5 text-slate-300" />
                      )}
                    </div>
                  </TableHead>
                  <TableHead className="cursor-pointer select-none hover:bg-slate-100/50 transition py-3" onClick={() => handleSort('assignedTo')}>
                    <div className="flex items-center gap-1">
                      Assigned
                      {sortField === 'assignedTo' ? (
                        sortOrder === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-indigo-600" /> : <ArrowDown className="w-3.5 h-3.5 text-indigo-600" />
                      ) : (
                        <ArrowUpDown className="w-3.5 h-3.5 text-slate-300" />
                      )}
                    </div>
                  </TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map(t => {
                  const milestones = t.milestones || [];
                  const hasMilestones = t.isBiggerTask || milestones.length > 0;
                  const completedMilestones = milestones.filter(m => m.completed).length;
                  const milestoneDiscussionCount = milestones.filter(m => m.needsDiscussion).length;

                  return (
                    <TableRow key={t.id} className={`hover:bg-slate-50 dark:hover:bg-slate-800/50 ${isOverdue(t) ? 'bg-red-50/50 dark:bg-red-950/20' : ''} ${t.needsDiscussion || milestoneDiscussionCount > 0 ? 'border-l-4 border-l-amber-400' : ''}`}>
                      <TableCell>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <button onClick={() => setDetail(t)} className="font-semibold text-indigo-600 dark:text-indigo-400 hover:underline text-left">{t.title}</button>
                          {hasMilestones && (
                            <span
                              onClick={() => setDetail(t)}
                              className="cursor-pointer inline-flex items-center gap-1 text-[11px] font-bold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/80 dark:text-indigo-300 px-2 py-0.5 rounded-full border border-indigo-200/60 dark:border-indigo-800/60 hover:bg-indigo-100 transition"
                              title={`${completedMilestones} of ${milestones.length} milestones completed`}
                            >
                              <Layers className="w-3 h-3" />
                              {completedMilestones}/{milestones.length}
                            </span>
                          )}
                          {(t.comments?.length > 0) && (
                            <button
                              onClick={() => setDetail(t)}
                              title={`${t.comments.length} comment${t.comments.length === 1 ? '' : 's'}`}
                              className="inline-flex items-center gap-0.5 text-[11px] text-slate-500 hover:text-indigo-600 bg-slate-100 hover:bg-indigo-50 dark:bg-slate-800 dark:hover:bg-indigo-950/50 rounded-full px-1.5 py-0.5 transition"
                            >
                              <MessageSquare className="w-3 h-3" />
                              <span className="leading-none">{t.comments.length}</span>
                            </button>
                          )}
                        </div>
                        {t.clientName && <div className="text-xs text-slate-500 dark:text-slate-400">Client: {t.clientName}</div>}
                        {(t.needsDiscussion || milestoneDiscussionCount > 0) && (
                          <div className="text-[10px] text-amber-700 dark:text-amber-300 mt-1 inline-flex items-center gap-1 bg-amber-100 dark:bg-amber-950/50 px-1.5 py-0.5 rounded">
                            🗣️ Discussion: {t.needsDiscussion ? userName(t.discussionWith) : `${milestoneDiscussionCount} milestone(s)`}
                          </div>
                        )}
                      </TableCell>
                      <TableCell><Badge variant="outline">{t.category}</Badge></TableCell>
                      <TableCell><PriorityBadge priority={t.priority} /></TableCell>
                      <TableCell>
                        <StatusBadge status={t.status} />
                        {t.status === 'Completed' && t.completedAt && (
                          <div className="text-[10px] text-emerald-700 dark:text-emerald-400 mt-0.5" title={`Completed at ${new Date(t.completedAt).toLocaleString()}${t.completedByName ? ' by ' + t.completedByName : ''}`}>
                            ✓ {new Date(t.completedAt).toLocaleDateString()}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-sm">
                        {t.dueDate ? new Date(t.dueDate).toLocaleDateString() : '-'}
                        {isOverdue(t) && <div className="text-xs text-red-600 dark:text-red-400 font-semibold">OVERDUE</div>}
                      </TableCell>
                      <TableCell className="text-sm">
                        {(() => {
                          const ids = (t.assignees && t.assignees.length) ? t.assignees : (t.assignedTo ? [t.assignedTo] : []);
                          if (!ids.length) return '-';
                          const names = ids.map(userName);
                          if (names.length === 1) return names[0];
                          return <span title={names.join(', ')}>{names[0]} <Badge variant="outline" className="ml-1">+{names.length - 1}</Badge></span>;
                        })()}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex gap-1 justify-end items-center">
                          {t.status !== 'Completed' && (<Button size="sm" variant="ghost" onClick={() => quickStatus(t, 'Completed')} title="Mark complete"><CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" /></Button>)}
                          {!hasMilestones && (
                            <Button size="sm" variant="ghost" onClick={() => quickConvertToBigger(t)} title="Convert to Bigger Task with Milestones">
                              <Layers className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                            </Button>
                          )}
                          <Button size="sm" variant="ghost" onClick={() => setDetail(t)} title="View Detail"><Eye className="w-4 h-4 text-slate-600 dark:text-slate-400" /></Button>
                          {canEditTask(t) && (<Button size="sm" variant="ghost" onClick={() => { setEditing(t); setOpen(true); }} title="Edit task"><Edit className="w-4 h-4" /></Button>)}
                          {canDeleteTask() && (<Button size="sm" variant="ghost" onClick={() => deleteTask(t.id)}><Trash2 className="w-4 h-4 text-red-500" /></Button>)}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
                {!filtered.length && (<TableRow><TableCell colSpan={7} className="text-center text-slate-500 py-8">No tasks found.</TableCell></TableRow>)}
              </TableBody>
            </Table>
          </div>
          <Pagination
            currentPage={page}
            totalItems={totalItems}
            limit={25}
            onPageChange={(p) => setPage(p)}
            className="-mx-3 sm:-mx-6 -mb-3 sm:-mb-6 mt-4 border-t"
          />
        </CardContent>
      </Card>
      {open && (<TaskForm users={users} initial={editing} currentUser={user} onClose={() => setOpen(false)} onSaved={() => { setOpen(false); load(); }} />)}
      {detail && (<TaskDetail task={detail} users={users} currentUser={user} onClose={() => { setDetail(null); setView('tasks', {}); }} onChanged={async () => { const d = await call(`tasks?id=${detail.id}`); const f = d.tasks?.[0] || d.data?.[0]; if (f) setDetail(f); load(); }} />)}
    </div>
  );
}

function TaskForm({ users, initial, onClose, onSaved, currentUser }) {
  const { call } = useApi();
  const [f, setF] = useState(initial ? {
    ...initial,
    isBiggerTask: !!initial.isBiggerTask || (Array.isArray(initial.milestones) && initial.milestones.length > 0),
    milestones: Array.isArray(initial.milestones) ? initial.milestones : [],
    needsDiscussion: !!initial.needsDiscussion,
    discussionWith: initial.discussionWith || '',
    recurrence: initial.recurrence || 'none',
    assignees: (initial.assignees && initial.assignees.length) ? initial.assignees : (initial.assignedTo ? [initial.assignedTo] : []),
  } : {
    title: '', description: '', category: 'Tax', priority: 'Medium',
    dueDate: '', assignedTo: currentUser?.id || '', assignees: currentUser?.id ? [currentUser.id] : [],
    clientName: '', recurrence: 'none',
    isBiggerTask: false, milestones: [],
    needsDiscussion: false, discussionWith: '',
  });

  const [newMilestoneTitle, setNewMilestoneTitle] = useState('');
  const [newMilestoneDesc, setNewMilestoneDesc] = useState('');
  const [newMilestoneDate, setNewMilestoneDate] = useState('');
  const [newMilestoneAssignee, setNewMilestoneAssignee] = useState('');
  const [newMilestoneDisc, setNewMilestoneDisc] = useState(false);
  const [newMilestoneDiscWith, setNewMilestoneDiscWith] = useState('');

  const seniors = (users || []).filter(u => u.role === 'admin' || u.role === 'manager');
  const [saving, setSaving] = useState(false);

  function addMilestone() {
    if (!newMilestoneTitle.trim()) {
      toast.error('Please enter milestone title');
      return;
    }
    const m = {
      id: (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : `m_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
      title: newMilestoneTitle.trim(),
      description: newMilestoneDesc.trim(),
      dueDate: newMilestoneDate || f.dueDate || '',
      assignedTo: newMilestoneAssignee || f.assignedTo || (f.assignees?.[0]) || currentUser?.id || '',
      assignees: newMilestoneAssignee ? [newMilestoneAssignee] : (f.assignees || (f.assignedTo ? [f.assignedTo] : [])),
      completed: false,
      status: 'Pending',
      needsDiscussion: !!newMilestoneDisc,
      discussionWith: newMilestoneDisc ? newMilestoneDiscWith : '',
    };
    setF(prev => ({ ...prev, milestones: [...(prev.milestones || []), m] }));
    setNewMilestoneTitle('');
    setNewMilestoneDesc('');
    setNewMilestoneDate('');
    setNewMilestoneAssignee('');
    setNewMilestoneDisc(false);
    setNewMilestoneDiscWith('');
  }

  function removeMilestone(idx) {
    setF(prev => ({
      ...prev,
      milestones: (prev.milestones || []).filter((_, i) => i !== idx)
    }));
  }

  async function submit(e) {
    e.preventDefault(); setSaving(true);
    try {
      if (initial) { await call(`tasks/${initial.id}`, { method: 'PUT', body: f }); toast.success('Task updated'); }
      else { await call('tasks', { method: 'POST', body: f }); toast.success('Task created'); }
      onSaved();
    } catch (e) { toast.error(e.message); } finally { setSaving(false); }
  }

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-3xl w-[95vw] max-h-[90vh] overflow-y-auto p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle>{initial ? 'Edit Task' : 'New Task'}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <Field label="Title *"><Input value={f.title} onChange={e => setF({ ...f, title: e.target.value })} required /></Field>
          <Field label="Description"><Textarea value={f.description} onChange={e => setF({ ...f, description: e.target.value })} rows={2} /></Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Category">
              <Select value={f.category} onValueChange={v => setF({ ...f, category: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{TASK_CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            <Field label="Priority">
              <Select value={f.priority} onValueChange={v => setF({ ...f, priority: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{PRIORITIES.map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            <Field label="Due Date"><Input type="date" value={f.dueDate ? f.dueDate.slice(0,10) : ''} onChange={e => setF({ ...f, dueDate: e.target.value })} /></Field>
            <Field label={`Assign To${f.assignees && f.assignees.length > 1 ? ` (${f.assignees.length})` : ''}`}>
              <div className="border rounded-md p-2 max-h-40 overflow-y-auto space-y-1">
                {users.length === 0 && <div className="text-xs text-slate-400">No users available</div>}
                {users.map(u => {
                  const arr = f.assignees || (f.assignedTo ? [f.assignedTo] : []);
                  const checked = arr.includes(u.id);
                  const isSelf = u.id === currentUser?.id;
                  return (
                    <label key={u.id} className="flex items-center gap-2 text-sm cursor-pointer hover:bg-slate-50 px-1 py-0.5 rounded">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          const next = new Set(arr);
                          if (e.target.checked) next.add(u.id); else next.delete(u.id);
                          const list = Array.from(next);
                          setF({ ...f, assignees: list, assignedTo: list[0] || '' });
                        }}
                      />
                      <span>
                        {u.name}
                        {isSelf && <span className="text-xs text-indigo-600 ml-1">(you)</span>}
                        <span className="text-xs text-slate-500 capitalize ml-1">({u.role})</span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </Field>
            {initial && (
              <Field label="Status">
                <Select value={f.status} onValueChange={v => setF({ ...f, status: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{TASK_STATUSES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                </Select>
              </Field>
            )}
            <Field label="Client Name (optional)"><Input value={f.clientName || ''} onChange={e => setF({ ...f, clientName: e.target.value })} /></Field>
            <Field label="Recurrence">
              <Select value={f.recurrence || 'none'} onValueChange={v => setF({ ...f, recurrence: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None (one-time)</SelectItem>
                  <SelectItem value="daily">Daily</SelectItem>
                  <SelectItem value="weekly">Weekly</SelectItem>
                  <SelectItem value="monthly">Monthly (e.g., GSTR-3B)</SelectItem>
                  <SelectItem value="quarterly">Quarterly (e.g., Advance Tax)</SelectItem>
                  <SelectItem value="half-yearly">Half-Yearly</SelectItem>
                  <SelectItem value="yearly">Yearly (e.g., Audit)</SelectItem>
                </SelectContent>
              </Select>
            </Field>
          </div>

          {/* Bigger Task & Milestones Feature Toggle */}
          <div className="rounded-xl border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/50 dark:bg-indigo-950/20 p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <Label htmlFor="biggerTaskSwitch" className="font-semibold text-indigo-950 dark:text-indigo-200 flex items-center gap-2 text-sm cursor-pointer">
                  <Layers className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  Bigger Task (Project with Milestones)
                </Label>
                <p className="text-xs text-indigo-700/80 dark:text-indigo-300/80 mt-0.5">
                  Convert this into a structured project with actionable milestones. Milestones inherit due dates and assignees by default.
                </p>
              </div>
              <Switch
                id="biggerTaskSwitch"
                checked={!!f.isBiggerTask}
                onCheckedChange={v => {
                  setF({
                    ...f,
                    isBiggerTask: v,
                    milestones: v && (!f.milestones || f.milestones.length === 0)
                      ? [{
                          id: (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : `m_${Date.now()}`,
                          title: 'Milestone 1',
                          description: '',
                          dueDate: f.dueDate || '',
                          assignedTo: f.assignedTo || (f.assignees?.[0]) || currentUser?.id || '',
                          assignees: f.assignees || (f.assignedTo ? [f.assignedTo] : []),
                          completed: false,
                          status: 'Pending',
                          needsDiscussion: false,
                          discussionWith: ''
                        }]
                      : f.milestones
                  });
                }}
              />
            </div>

            {f.isBiggerTask && (
              <div className="pt-3 border-t border-indigo-200/70 dark:border-indigo-800/70 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-indigo-900 dark:text-indigo-200 uppercase tracking-wider">
                    Milestones ({(f.milestones || []).length})
                  </span>
                </div>

                {/* Milestone list */}
                {(f.milestones || []).length > 0 ? (
                  <div className="space-y-2">
                    {f.milestones.map((m, idx) => (
                      <div key={m.id || idx} className="p-2.5 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 flex items-start justify-between gap-2 text-xs">
                        <div className="space-y-1 flex-1 min-w-0">
                          <div className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                            <span className="w-5 h-5 rounded-full bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 font-bold flex items-center justify-center text-[10px]">
                              {idx + 1}
                            </span>
                            <span className="truncate">{m.title}</span>
                          </div>
                          {m.description && <p className="text-slate-500 text-[11px] line-clamp-1">{m.description}</p>}
                          <div className="flex items-center gap-2 text-[10px] text-slate-500 flex-wrap">
                            {m.dueDate && <span>📅 {new Date(m.dueDate).toLocaleDateString()}</span>}
                            {m.assignedTo && <span>👤 {users.find(u => u.id === m.assignedTo)?.name || m.assignedTo}</span>}
                            {m.needsDiscussion && (
                              <span className="text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/60 px-1.5 py-0.5 rounded font-medium">
                                🗣️ Discuss with {users.find(u => u.id === m.discussionWith)?.name || m.discussionWith}
                              </span>
                            )}
                          </div>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-7 w-7 p-0 text-red-500 hover:text-red-700 hover:bg-red-50"
                          onClick={() => removeMilestone(idx)}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 italic">No milestones added yet.</p>
                )}

                {/* Inline Milestone Adder */}
                <div className="p-3 bg-white dark:bg-slate-900/80 rounded-lg border border-dashed border-indigo-300 dark:border-indigo-800 space-y-2.5">
                  <div className="font-semibold text-xs text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <Plus className="w-3.5 h-3.5 text-indigo-600" /> Add Milestone
                  </div>
                  <Input
                    placeholder="Milestone title (e.g. Document Verification, Filing, Client Review)"
                    value={newMilestoneTitle}
                    onChange={e => setNewMilestoneTitle(e.target.value)}
                    className="h-8 text-xs"
                  />
                  <Input
                    placeholder="Brief description or deliverables (optional)"
                    value={newMilestoneDesc}
                    onChange={e => setNewMilestoneDesc(e.target.value)}
                    className="h-8 text-xs"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <Label className="text-[10px] text-slate-500">Milestone Due Date</Label>
                      <Input
                        type="date"
                        value={newMilestoneDate || (f.dueDate ? f.dueDate.slice(0,10) : '')}
                        onChange={e => setNewMilestoneDate(e.target.value)}
                        className="h-8 text-xs"
                      />
                    </div>
                    <div>
                      <Label className="text-[10px] text-slate-500">Assignee</Label>
                      <Select value={newMilestoneAssignee || f.assignedTo || 'none'} onValueChange={v => setNewMilestoneAssignee(v === 'none' ? '' : v)}>
                        <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Select staff..." /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">Default (Inherit task assignee)</SelectItem>
                          {users.map(u => <SelectItem key={u.id} value={u.id}>{u.name} ({u.role})</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        id="mDisc"
                        checked={newMilestoneDisc}
                        onChange={e => setNewMilestoneDisc(e.target.checked)}
                        className="h-3.5 w-3.5 rounded border-slate-300 text-amber-600 focus:ring-amber-500 cursor-pointer"
                      />
                      <label htmlFor="mDisc" className="text-xs text-amber-900 dark:text-amber-300 font-medium cursor-pointer">
                        🗣️ Needs Manager Discussion
                      </label>
                    </div>

                    {newMilestoneDisc && (
                      <Select value={newMilestoneDiscWith || 'none'} onValueChange={v => setNewMilestoneDiscWith(v === 'none' ? '' : v)}>
                        <SelectTrigger className="h-7 text-xs w-48"><SelectValue placeholder="Select manager..." /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">-- Select manager --</SelectItem>
                          {seniors.map(u => <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    )}
                  </div>

                  <Button type="button" size="sm" variant="secondary" onClick={addMilestone} className="w-full text-xs h-8">
                    <Plus className="w-3.5 h-3.5 mr-1" /> Add to Milestones
                  </Button>
                </div>
              </div>
            )}
          </div>

          <div className="rounded-lg border border-amber-200 bg-amber-50 dark:bg-amber-950/20 p-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <Label htmlFor="needsdisc" className="font-semibold text-amber-900 dark:text-amber-300 flex items-center gap-2 text-sm">
                  🗣️ Needs discussion with manager / admin
                </Label>
                <p className="text-xs text-amber-700 dark:text-amber-400 mt-1">
                  Flag this task for guidance. It will appear in the selected manager/admin&apos;s task list with a discussion badge.
                </p>
              </div>
              <Switch id="needsdisc" checked={!!f.needsDiscussion} onCheckedChange={v => setF({ ...f, needsDiscussion: v, discussionWith: v ? f.discussionWith : '' })} />
            </div>
            {f.needsDiscussion && (
              <div className="mt-3">
                <Field label="Discuss with *">
                  <Select value={f.discussionWith || 'none'} onValueChange={v => setF({ ...f, discussionWith: v === 'none' ? '' : v })}>
                    <SelectTrigger><SelectValue placeholder="Select admin or manager..." /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">-- Select admin or manager --</SelectItem>
                      {seniors.map(u => <SelectItem key={u.id} value={u.id}>{u.name} ({u.role})</SelectItem>)}
                    </SelectContent>
                  </Select>
                </Field>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save Task'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function TaskDetail({ task, users, currentUser, onClose, onChanged }) {
  const { call } = useApi();
  const [comment, setComment] = useState('');
  const [reassignTo, setReassignTo] = useState(task.assignedTo || '');

  // State for adding a milestone inside task detail
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newDueDate, setNewDueDate] = useState(task.dueDate ? task.dueDate.slice(0, 10) : '');
  const [newAssignee, setNewAssignee] = useState(task.assignedTo || (task.assignees?.[0]) || currentUser?.id || '');
  const [newDisc, setNewDisc] = useState(false);
  const [newDiscWith, setNewDiscWith] = useState('');
  const [newDiscNote, setNewDiscNote] = useState('');
  const [addingMilestone, setAddingMilestone] = useState(false);

  function userName(id) { return users.find(u => u.id === id)?.name || '-'; }
  const seniors = (users || []).filter(u => u.role === 'admin' || u.role === 'manager');

  const milestones = Array.isArray(task.milestones) ? task.milestones : [];
  const completedMilestones = milestones.filter(m => m.completed);
  const percentComplete = milestones.length > 0 ? Math.round((completedMilestones.length / milestones.length) * 100) : 0;

  async function addComment() {
    if (!comment.trim()) return;
    try { await call(`tasks/${task.id}/comments`, { method: 'PUT', body: { comment } }); setComment(''); toast.success('Comment added'); onChanged(); }
    catch (e) { toast.error(e.message); }
  }

  async function setStatus(status) {
    try { await call(`tasks/${task.id}`, { method: 'PUT', body: { status } }); toast.success(`Marked ${status}`); onChanged(); }
    catch (e) { toast.error(e.message); }
  }

  async function convertToBiggerTask() {
    try {
      const initialMilestone = {
        id: (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : `m_${Date.now()}`,
        title: `${task.title} - Phase 1`,
        description: '',
        dueDate: task.dueDate || '',
        assignedTo: task.assignedTo || (task.assignees?.[0]) || currentUser?.id || '',
        assignees: task.assignees || (task.assignedTo ? [task.assignedTo] : []),
        completed: false,
        status: 'Pending',
        needsDiscussion: false,
        discussionWith: ''
      };
      await call(`tasks/${task.id}`, {
        method: 'PUT',
        body: {
          isBiggerTask: true,
          milestones: milestones.length > 0 ? milestones : [initialMilestone]
        }
      });
      toast.success('Task converted to Bigger Task with Milestones!');
      onChanged();
    } catch (e) {
      toast.error(e.message);
    }
  }

  async function toggleMilestoneStatus(milestoneId, completed) {
    try {
      const updated = milestones.map(m => {
        if (m.id === milestoneId) {
          return {
            ...m,
            completed,
            status: completed ? 'Completed' : 'Pending',
            completedAt: completed ? new Date().toISOString() : null,
            completedBy: completed ? currentUser?.id : null,
            completedByName: completed ? currentUser?.name : null
          };
        }
        return m;
      });
      await call(`tasks/${task.id}`, { method: 'PUT', body: { milestones: updated } });
      toast.success(completed ? 'Milestone marked completed' : 'Milestone reopened');
      onChanged();
    } catch (e) {
      toast.error(e.message);
    }
  }

  async function handleAddMilestone(e) {
    e.preventDefault();
    if (!newTitle.trim()) {
      toast.error('Please provide a milestone title');
      return;
    }
    try {
      const newM = {
        id: (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : `m_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
        title: newTitle.trim(),
        description: newDesc.trim(),
        dueDate: newDueDate || task.dueDate || '',
        assignedTo: newAssignee || task.assignedTo || currentUser?.id || '',
        assignees: newAssignee ? [newAssignee] : (task.assignees || (task.assignedTo ? [task.assignedTo] : [])),
        completed: false,
        status: 'Pending',
        needsDiscussion: !!newDisc,
        discussionWith: newDisc ? newDiscWith : '',
        discussionNote: newDisc ? newDiscNote : '',
        discussionRaisedAt: newDisc ? new Date().toISOString() : null,
        discussionRaisedBy: newDisc ? currentUser?.id : null,
        discussionRaisedByName: newDisc ? currentUser?.name : null,
      };

      const updated = [...milestones, newM];
      await call(`tasks/${task.id}`, { method: 'PUT', body: { isBiggerTask: true, milestones: updated } });
      toast.success('Milestone added successfully');
      setNewTitle('');
      setNewDesc('');
      setNewDisc(false);
      setNewDiscWith('');
      setNewDiscNote('');
      setAddingMilestone(false);
      onChanged();
    } catch (e) {
      toast.error(e.message);
    }
  }

  async function deleteMilestone(milestoneId) {
    if (!confirm('Remove this milestone?')) return;
    try {
      const updated = milestones.filter(m => m.id !== milestoneId);
      await call(`tasks/${task.id}`, { method: 'PUT', body: { milestones: updated } });
      toast.success('Milestone removed');
      onChanged();
    } catch (e) {
      toast.error(e.message);
    }
  }

  async function toggleMilestoneDiscussion(milestone, needsDiscussion, discussionWith = '') {
    try {
      const updated = milestones.map(m => {
        if (m.id === milestone.id) {
          return {
            ...m,
            needsDiscussion,
            discussionWith: needsDiscussion ? (discussionWith || m.discussionWith || seniors[0]?.id) : '',
            discussionRaisedAt: needsDiscussion ? new Date().toISOString() : null,
            discussionRaisedBy: needsDiscussion ? currentUser?.id : null,
            discussionRaisedByName: needsDiscussion ? currentUser?.name : null,
            discussionResolvedAt: !needsDiscussion ? new Date().toISOString() : null,
            discussionResolvedBy: !needsDiscussion ? currentUser?.id : null,
            discussionResolvedByName: !needsDiscussion ? currentUser?.name : null,
          };
        }
        return m;
      });
      await call(`tasks/${task.id}`, { method: 'PUT', body: { milestones: updated } });
      toast.success(needsDiscussion ? 'Milestone flagged for manager discussion' : 'Milestone discussion resolved');
      onChanged();
    } catch (e) {
      toast.error(e.message);
    }
  }

  async function resolveDiscussion(reassign) {
    try {
      const body = { needsDiscussion: false, discussionWith: '', discussionResolvedAt: new Date().toISOString(), discussionResolvedBy: currentUser?.id, discussionResolvedByName: currentUser?.name };
      if (reassign && reassignTo) body.assignedTo = reassignTo;
      await call(`tasks/${task.id}`, { method: 'PUT', body });
      toast.success(reassign ? 'Discussion resolved & task reassigned' : 'Discussion resolved');
      onChanged();
    } catch (e) { toast.error(e.message); }
  }

  const taskAssigneeList = (task.assignees && task.assignees.length) ? task.assignees : (task.assignedTo ? [task.assignedTo] : []);
  const taskMilestoneAssigneeList = Array.isArray(task.milestones) ? task.milestones.flatMap(m => (m.assignees && m.assignees.length ? m.assignees : (m.assignedTo ? [m.assignedTo] : []))) : [];
  const isUserAssigned = currentUser && (taskAssigneeList.includes(currentUser.id) || taskMilestoneAssigneeList.includes(currentUser.id) || task.createdBy === currentUser.id);

  const canResolveDiscussion = task.needsDiscussion && currentUser && (currentUser.role === 'admin' || currentUser.role === 'manager') && task.discussionWith === currentUser.id;
  const canEditStatus = currentUser && (currentUser.role !== 'staff' || isUserAssigned);

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-3xl w-[95vw] max-h-[90vh] overflow-y-auto p-4 sm:p-6 space-y-4">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 flex-wrap text-lg">
            {task.title}
            <StatusBadge status={task.status} />
            {task.isBiggerTask && (
              <Badge className="bg-indigo-600 text-white font-medium flex items-center gap-1">
                <Layers className="w-3.5 h-3.5" />
                Bigger Task
              </Badge>
            )}
            {task.needsDiscussion && (
              <span className="text-xs bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300 px-2 py-1 rounded-full font-medium">
                🗣️ Discussion: {userName(task.discussionWith)}
              </span>
            )}
          </DialogTitle>
          <DialogDescription>{task.description || 'No description provided'}</DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          <Info label="Category" value={task.category} />
          <Info label="Priority" value={task.priority} />
          <Info label="Due Date" value={task.dueDate ? new Date(task.dueDate).toLocaleDateString() : '-'} />
          <Info label="Assigned To" value={taskAssigneeList.length ? taskAssigneeList.map(userName).join(', ') : '-'} />
          <Info label="Client" value={task.clientName || '-'} />
          <Info label="Created" value={`${new Date(task.createdAt).toLocaleString()}${task.createdByName ? ' by ' + task.createdByName : ''}`} />
          {task.status === 'Completed' && (
            <Info
              label="Completed On"
              value={task.completedAt ? `${new Date(task.completedAt).toLocaleString()}${task.completedByName ? ` by ${task.completedByName}` : ''}` : 'Marked Completed'}
            />
          )}
          {task.recurrence && task.recurrence !== 'none' && <Info label="Recurrence" value={task.recurrence} />}
          {task.discussionRaisedByName && <Info label="Discussion raised by" value={task.discussionRaisedByName} />}
        </div>

        {/* Bigger Task Milestones Section */}
        {task.isBiggerTask ? (
          <div className="rounded-xl border border-indigo-200 dark:border-indigo-900/60 bg-slate-50/50 dark:bg-slate-900/50 p-4 space-y-3.5">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <Milestone className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                <h3 className="font-semibold text-sm text-slate-900 dark:text-slate-100">
                  Project Milestones ({completedMilestones.length}/{milestones.length})
                </h3>
              </div>
              <Button
                size="sm"
                variant={addingMilestone ? 'outline' : 'default'}
                onClick={() => setAddingMilestone(!addingMilestone)}
                className="h-8 text-xs"
              >
                {addingMilestone ? 'Cancel' : <><Plus className="w-3.5 h-3.5 mr-1" /> Add Milestone</>}
              </Button>
            </div>

            {/* Progress Bar */}
            <div className="space-y-1">
              <div className="flex justify-between text-xs font-medium text-slate-600 dark:text-slate-400">
                <span>Overall Progress</span>
                <span>{percentComplete}% Complete</span>
              </div>
              <div className="w-full bg-slate-200 dark:bg-slate-700 h-2 rounded-full overflow-hidden">
                <div
                  className="bg-indigo-600 dark:bg-indigo-500 h-full rounded-full transition-all duration-300"
                  style={{ width: `${percentComplete}%` }}
                />
              </div>
            </div>

            {/* Add Milestone Form */}
            {addingMilestone && (
              <form onSubmit={handleAddMilestone} className="p-3.5 bg-white dark:bg-slate-900 rounded-lg border border-indigo-200 dark:border-indigo-800 space-y-3 animate-in fade-in duration-150">
                <div className="font-semibold text-xs text-indigo-900 dark:text-indigo-200">
                  Add Milestone Deliverable
                </div>
                <Input
                  placeholder="Milestone title (e.g. Audit documentation check) *"
                  value={newTitle}
                  onChange={e => setNewTitle(e.target.value)}
                  className="text-xs"
                  required
                />
                <Textarea
                  placeholder="Milestone description or specific requirements..."
                  value={newDesc}
                  onChange={e => setNewDesc(e.target.value)}
                  rows={2}
                  className="text-xs"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs">Due Date (inherited from task by default)</Label>
                    <Input
                      type="date"
                      value={newDueDate}
                      onChange={e => setNewDueDate(e.target.value)}
                      className="text-xs mt-1"
                    />
                  </div>
                  <div>
                    <Label className="text-xs">Assigned Staff</Label>
                    <Select value={newAssignee || 'none'} onValueChange={v => setNewAssignee(v === 'none' ? '' : v)}>
                      <SelectTrigger className="text-xs mt-1"><SelectValue placeholder="Select staff..." /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Default ({userName(task.assignedTo)})</SelectItem>
                        {users.map(u => <SelectItem key={u.id} value={u.id}>{u.name} ({u.role})</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="p-2.5 bg-amber-50 dark:bg-amber-950/30 rounded-lg border border-amber-200 dark:border-amber-900/60 space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="newMDisc" className="text-xs font-semibold text-amber-900 dark:text-amber-300 flex items-center gap-1.5 cursor-pointer">
                      🗣️ Mark this milestone for manager discussion
                    </Label>
                    <Switch id="newMDisc" checked={newDisc} onCheckedChange={setNewDisc} />
                  </div>
                  {newDisc && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                      <div>
                        <Label className="text-[11px] text-amber-800 dark:text-amber-400">Discuss with manager *</Label>
                        <Select value={newDiscWith || 'none'} onValueChange={v => setNewDiscWith(v === 'none' ? '' : v)}>
                          <SelectTrigger className="text-xs mt-0.5"><SelectValue placeholder="Select manager..." /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">-- Select manager --</SelectItem>
                            {seniors.map(u => <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label className="text-[11px] text-amber-800 dark:text-amber-400">Discussion note</Label>
                        <Input
                          placeholder="What needs guidance?"
                          value={newDiscNote}
                          onChange={e => setNewDiscNote(e.target.value)}
                          className="text-xs mt-0.5"
                        />
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => setAddingMilestone(false)}>Cancel</Button>
                  <Button type="submit" size="sm">Save Milestone</Button>
                </div>
              </form>
            )}

            {/* Milestone List */}
            {milestones.length > 0 ? (
              <div className="space-y-2.5">
                {milestones.map((m, idx) => {
                  const mOverdue = m.dueDate && !m.completed && new Date(m.dueDate) < new Date(new Date().setHours(0,0,0,0));
                  const isManagerForMilestone = m.needsDiscussion && currentUser && (currentUser.role === 'admin' || currentUser.role === 'manager') && m.discussionWith === currentUser.id;

                  return (
                    <div
                      key={m.id || idx}
                      className={`p-3 rounded-lg border transition-all ${
                        m.completed
                          ? 'bg-slate-50 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800 opacity-75'
                          : m.needsDiscussion
                          ? 'bg-amber-50/40 dark:bg-amber-950/20 border-amber-300 dark:border-amber-900/60'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <input
                          type="checkbox"
                          checked={!!m.completed}
                          onChange={(e) => toggleMilestoneStatus(m.id, e.target.checked)}
                          className="mt-1 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <h4 className={`font-semibold text-xs sm:text-sm ${m.completed ? 'line-through text-slate-400 dark:text-slate-500' : 'text-slate-900 dark:text-slate-100'}`}>
                              {idx + 1}. {m.title}
                            </h4>
                            <div className="flex items-center gap-1">
                              {m.needsDiscussion ? (
                                <Badge variant="outline" className="text-[10px] bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border-amber-300">
                                  🗣️ Discussion
                                </Badge>
                              ) : null}
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 w-7 p-0 text-red-500 hover:bg-red-50"
                                onClick={() => deleteMilestone(m.id)}
                                title="Delete Milestone"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </Button>
                            </div>
                          </div>

                          {m.description && (
                            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                              {m.description}
                            </p>
                          )}

                          <div className="flex items-center gap-3 mt-2 text-xs text-slate-500 flex-wrap">
                            <span className={`inline-flex items-center gap-1 ${mOverdue ? 'text-red-600 font-bold' : ''}`}>
                              <Calendar className="w-3 h-3" />
                              {m.dueDate ? new Date(m.dueDate).toLocaleDateString() : 'No due date'}
                              {mOverdue && <span className="text-[10px] bg-red-100 text-red-700 px-1 rounded">OVERDUE</span>}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <User className="w-3 h-3" />
                              {userName(m.assignedTo)}
                            </span>
                            {m.completed && m.completedByName && (
                              <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                                ✓ Completed by {m.completedByName}
                              </span>
                            )}
                          </div>

                          {/* Milestone Discussion Callout */}
                          {m.needsDiscussion && (
                            <div className="mt-2 p-2 bg-amber-100/70 dark:bg-amber-950/50 rounded-md border border-amber-300/80 dark:border-amber-900/60 text-xs space-y-1.5">
                              <div className="flex items-center justify-between">
                                <span className="font-semibold text-amber-900 dark:text-amber-300">
                                  🗣️ Awaiting input from: {userName(m.discussionWith)}
                                </span>
                                {isManagerForMilestone && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="h-6 text-[10px] border-amber-400 text-amber-900 dark:text-amber-200 hover:bg-amber-200"
                                    onClick={() => toggleMilestoneDiscussion(m, false)}
                                  >
                                    <CheckCircle2 className="w-3 h-3 mr-1" /> Mark Resolved
                                  </Button>
                                )}
                              </div>
                              {m.discussionNote && <p className="text-amber-800 dark:text-amber-400 text-[11px]">{m.discussionNote}</p>}
                            </div>
                          )}

                          {/* Milestone Discussion Toggle button if not flagged */}
                          {!m.needsDiscussion && !m.completed && (
                            <div className="mt-2">
                              <button
                                type="button"
                                onClick={() => toggleMilestoneDiscussion(m, true, seniors[0]?.id)}
                                className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1"
                              >
                                🗣️ Flag milestone for manager discussion
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-6 border border-dashed rounded-lg text-xs text-slate-500">
                No milestones added yet. Click &quot;Add Milestone&quot; above to break this task down.
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-indigo-200 dark:border-indigo-800/80 bg-indigo-50/30 dark:bg-indigo-950/10 p-4 flex items-center justify-between gap-3">
            <div>
              <h4 className="font-semibold text-sm text-indigo-950 dark:text-indigo-200 flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                Want to break this down into Milestones?
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Convert this task into a Bigger Task to create phased milestones, sub-deadlines, and manager discussion checkpoints.
              </p>
            </div>
            <Button size="sm" onClick={convertToBiggerTask} className="shrink-0 bg-indigo-600 hover:bg-indigo-700 text-white">
              <Layers className="w-3.5 h-3.5 mr-1" /> Convert to Bigger Task
            </Button>
          </div>
        )}

        {canResolveDiscussion && (
          <div className="rounded-lg border-2 border-amber-300 bg-amber-50 dark:bg-amber-950/40 p-4 space-y-3">
            <div className="font-semibold text-amber-900 dark:text-amber-300 flex items-center gap-2">🗣️ Awaiting your discussion on parent task</div>
            <p className="text-xs text-amber-800 dark:text-amber-400">
              Raised by <strong>{task.discussionRaisedByName || 'staff'}</strong>{task.discussionRaisedAt ? ` on ${new Date(task.discussionRaisedAt).toLocaleString()}` : ''}.
              Add comments below, then resolve and optionally re-assign back to a staff member.
            </p>
            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2">
                <Label className="text-xs">Reassign to (optional)</Label>
                <Select value={reassignTo || 'keep'} onValueChange={v => setReassignTo(v === 'keep' ? task.assignedTo : v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="keep">Keep current ({userName(task.assignedTo)})</SelectItem>
                    {users.filter(u => u.id !== task.assignedTo).map(u => <SelectItem key={u.id} value={u.id}>{u.name} ({u.role})</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-end">
                <Button className="w-full" onClick={() => resolveDiscussion(true)}>
                  <CheckCircle2 className="w-4 h-4 mr-1" /> Resolve {reassignTo !== task.assignedTo ? '& Reassign' : ''}
                </Button>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={() => resolveDiscussion(false)}>Mark Discussion Resolved (no reassign)</Button>
          </div>
        )}

        {canEditStatus && (
          <div className="flex gap-2 flex-wrap">
            {TASK_STATUSES.map(s => (
              <Button key={s} size="sm" variant={task.status === s ? 'default' : 'outline'} onClick={() => setStatus(s)}>{s}</Button>
            ))}
          </div>
        )}
        <Separator />
        <div>
          <div className="font-semibold mb-2 text-sm">Comments & Activity</div>
          <ScrollArea className="h-40 border rounded-md p-2">
            {(task.comments || []).length === 0 && <div className="text-sm text-slate-500">No comments yet.</div>}
            {(task.comments || []).map(c => (
              <div key={c.id} className="text-sm border-b pb-2 mb-2">
                <div>{c.text}</div>
                <div className="text-xs text-slate-500">{c.by} • {new Date(c.at).toLocaleString()}</div>
              </div>
            ))}
          </ScrollArea>
          <div className="flex gap-2 mt-2">
            <Input value={comment} onChange={e => setComment(e.target.value)} placeholder="Add comment..." />
            <Button onClick={addComment}>Add</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Quotations({ user, viewParams = {}, setView }) {
  const { call } = useApi();
  const [items, setItems] = useState([]);
  const [brandings, setBrandings] = useState([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [sortField, setSortField] = useState('quotationNumber');
  const [sortOrder, setSortOrder] = useState('desc');

  const [page, setPage] = useState(1);
  const [totalItems, setTotalItems] = useState(0);

  function handleSort(field) {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  }

  const sortedItems = useMemo(() => {
    return [...items].sort((a, b) => {
      let valA = a[sortField];
      let valB = b[sortField];
      if (sortField === 'servicesCount') {
        valA = (a.services || []).length;
        valB = (b.services || []).length;
      }
      if (valA === undefined || valA === null) valA = '';
      if (valB === undefined || valB === null) valB = '';
      if (typeof valA === 'string') {
        return sortOrder === 'asc'
          ? valA.localeCompare(valB)
          : valB.localeCompare(valA);
      } else {
        return sortOrder === 'asc'
          ? (valA > valB ? 1 : -1)
          : (valB > valA ? 1 : -1);
      }
    });
  }, [items, sortField, sortOrder]);

  async function load(currentPage = page) {
    try {
      const [d, b] = await Promise.all([
        call(`quotations?page=${currentPage}&limit=25`),
        call('brandings')
      ]);
      setItems(d.quotations || []);
      setTotalItems(d.total || 0);
      setBrandings(b.brandings || []);
      if (viewParams.openId) {
        let f = (d.quotations || []).find(x => x.id === viewParams.openId);
        if (f) {
          setEditing(f); setOpen(true);
        } else {
          try {
            const res = await call(`quotations?id=${viewParams.openId}`);
            if (res.quotations && res.quotations[0]) {
              setEditing(res.quotations[0]); setOpen(true);
            }
          } catch {}
        }
      }
    } catch (e) { toast.error(e.message); }
  }

  useEffect(() => {
    load(page);
  }, [page, viewParams.openId]);

  async function deleteQ(id) {
    if (!confirm('Delete quotation?')) return;
    try { await call(`quotations/${id}`, { method: 'DELETE' }); toast.success('Deleted'); load(); }
    catch (e) { toast.error(e.message); }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Quotations"
        subtitle={`${sortedItems.length} of ${totalItems} quotations • Generate, edit and download professional PDF quotations`}
        action={<Button onClick={() => { setEditing(null); setOpen(true); }}><Plus className="w-4 h-4 mr-2" />New Quotation</Button>}
      />
      <Card>
        <CardContent className="pt-4">
          <Table>
            <TableHeader>
              <TableRow>
                <SortableHeader label="Quotation #" field="quotationNumber" currentField={sortField} currentOrder={sortOrder} onSort={handleSort} />
                <SortableHeader label="Client" field="clientName" currentField={sortField} currentOrder={sortOrder} onSort={handleSort} />
                <SortableHeader label="Services" field="servicesCount" currentField={sortField} currentOrder={sortOrder} onSort={handleSort} />
                <SortableHeader label="Subtotal" field="subtotal" currentField={sortField} currentOrder={sortOrder} onSort={handleSort} className="text-right" />
                <SortableHeader label="GST" field="gstAmount" currentField={sortField} currentOrder={sortOrder} onSort={handleSort} className="text-right" />
                <SortableHeader label="Total" field="total" currentField={sortField} currentOrder={sortOrder} onSort={handleSort} className="text-right" />
                <SortableHeader label="Date" field="createdAt" currentField={sortField} currentOrder={sortOrder} onSort={handleSort} />
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedItems.map(q => (
                <TableRow key={q.id} className="hover:bg-slate-50">
                  <TableCell className="font-mono text-sm">
                    <button onClick={() => { setEditing(q); setOpen(true); }} className="text-indigo-600 hover:underline">{q.quotationNumber}</button>
                  </TableCell>
                  <TableCell>
                    <button onClick={() => { setEditing(q); setOpen(true); }} className="font-medium text-indigo-600 hover:underline text-left">{q.clientName}</button>
                    {q.companyName && <div className="text-xs text-slate-500">{q.companyName}</div>}
                  </TableCell>
                  <TableCell className="text-sm">{(q.services || []).length} items</TableCell>
                  <TableCell className="text-right text-sm">₹{q.subtotal.toLocaleString('en-IN')}</TableCell>
                  <TableCell className="text-right text-sm">{q.gstApplicable ? `₹${q.gstAmount.toLocaleString('en-IN')}` : '-'}</TableCell>
                  <TableCell className="text-right font-semibold">₹{q.total.toLocaleString('en-IN')}</TableCell>
                  <TableCell className="text-sm">
                    {new Date(q.createdAt).toLocaleDateString()}
                    {q.updatedAt && q.updatedAt !== q.createdAt && (
                      <div className="text-[10px] text-amber-600">Edited {new Date(q.updatedAt).toLocaleDateString()}</div>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex gap-1 justify-end">
                      <Button size="sm" variant="ghost" onClick={() => { setEditing(q); setOpen(true); }} title="Edit"><Edit className="w-4 h-4" /></Button>
                      <Button size="sm" variant="ghost" onClick={() => generateQuotationPDF(q, resolveDocBranding(q, brandings))} title="Download PDF"><FileDown className="w-4 h-4 text-indigo-600" /></Button>
                      {user.role !== 'staff' && (<Button size="sm" variant="ghost" onClick={() => deleteQ(q.id)}><Trash2 className="w-4 h-4 text-red-500" /></Button>)}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {!sortedItems.length && (<TableRow><TableCell colSpan={8} className="text-center text-slate-500 py-8">No quotations yet. Create one to generate a PDF.</TableCell></TableRow>)}
            </TableBody>
          </Table>
          <Pagination
            currentPage={page}
            totalItems={totalItems}
            limit={25}
            onPageChange={(p) => setPage(p)}
            className="-mx-6 -mb-6 mt-4 border-t"
          />
        </CardContent>
      </Card>
      {open && <QuotationForm initial={editing} brandings={brandings} onClose={() => { setOpen(false); setEditing(null); setView('quotations', {}); }} onSaved={(q) => { setOpen(false); setEditing(null); setView('quotations', {}); load(); generateQuotationPDF(q, resolveDocBranding(q, brandings)); }} />}
    </div>
  );
}

function QuotationForm({ initial, brandings = [], onClose, onSaved }) {
  const { call } = useApi();
  const startProfile = defaultBrandingProfile(brandings);
  const [f, setF] = useState(initial ? {
    brandingId: initial.brandingId || '',
    clientName: initial.clientName || '',
    companyName: initial.companyName || '',
    clientAddress: initial.clientAddress || '',
    clientEmail: initial.clientEmail || '',
    clientPhone: initial.clientPhone || '',
    services: initial.services || [],
    gstApplicable: !!initial.gstApplicable,
    validUntil: initial.validUntil || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
    terms: initial.terms || '',
    firmName: initial.firmName || '',
    firmAddress: initial.firmAddress || '',
    firmGstin: initial.firmGstin || '',
    firmContact: initial.firmContact || '',
  } : {
    brandingId: startProfile ? startProfile.id : '',
    clientName: '', companyName: '', clientAddress: '', clientEmail: '', clientPhone: '',
    services: [{ name: 'GST Return Filing (Monthly)', description: 'Monthly GST return filing & reconciliation', qty: 12, price: 2500 }],
    gstApplicable: true,
    validUntil: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
    terms: 'Payment due within 15 days. Quotation valid for 30 days from issue date. All prices in INR.',
    firmName: startProfile ? startProfile.firmName || '' : '',
    firmAddress: startProfile ? startProfile.firmAddress || '' : '',
    firmGstin: startProfile ? startProfile.firmGstin || '' : '',
    firmContact: startProfile ? startProfile.firmContact || '' : '',
  });
  const [saving, setSaving] = useState(false);

  // The default profile arrives with the parent's data; fill the letterhead
  // fields from it the first time it is available on a new quotation.
  useEffect(() => {
    if (initial) return; // an existing quotation keeps what it was issued with
    const p = defaultBrandingProfile(brandings);
    if (!p) return;
    setF(prev => ({
      ...prev,
      brandingId: prev.brandingId || p.id,
      firmName: prev.firmName || p.firmName || '',
      firmAddress: prev.firmAddress || p.firmAddress || '',
      firmGstin: prev.firmGstin || p.firmGstin || '',
      firmContact: prev.firmContact || p.firmContact || '',
    }));
  }, [brandings.length]);

  function pickBranding(id) {
    const p = (brandings || []).find(b => b.id === id);
    setF(prev => ({
      ...prev,
      brandingId: id,
      firmName: p ? p.firmName || '' : prev.firmName,
      firmAddress: p ? p.firmAddress || '' : prev.firmAddress,
      firmGstin: p ? p.firmGstin || '' : prev.firmGstin,
      firmContact: p ? p.firmContact || '' : prev.firmContact,
    }));
  }

  const pickerProfiles = (() => {
    const active = activeBrandingProfiles(brandings);
    const current = f.brandingId ? (brandings || []).find(b => b.id === f.brandingId) : null;
    return current && !active.some(b => b.id === current.id) ? [...active, current] : active;
  })();
  function updateService(i, k, v) {
    const arr = [...f.services]; arr[i] = { ...arr[i], [k]: v }; setF({ ...f, services: arr });
  }
  function addService() { setF({ ...f, services: [...f.services, { name: '', description: '', qty: 1, price: 0 }] }); }
  function removeService(i) { setF({ ...f, services: f.services.filter((_, idx) => idx !== i) }); }

  const subtotal = f.services.reduce((s, it) => s + (Number(it.price) || 0) * (Number(it.qty) || 1), 0);
  const gstAmount = f.gstApplicable ? +(subtotal * 0.18).toFixed(2) : 0;
  const total = +(subtotal + gstAmount).toFixed(2);

  async function submit(e) {
    e.preventDefault();
    if (!f.clientName) { toast.error('Client name required'); return; }
    if (!f.services.length) { toast.error('Add at least one service'); return; }
    setSaving(true);
    try {
      let d;
      if (initial) {
        d = await call(`quotations/${initial.id}`, { method: 'PUT', body: f });
        toast.success(`Quotation ${d.quotation.quotationNumber} updated!`);
      } else {
        d = await call('quotations', { method: 'POST', body: f });
        toast.success(`Quotation ${d.quotation.quotationNumber} created!`);
      }
      onSaved(d.quotation);
    } catch (e) { toast.error(e.message); } finally { setSaving(false); }
  }
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-4xl w-[95vw] max-h-[90vh] overflow-y-auto p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle>{initial ? `Edit Quotation ${initial.quotationNumber}` : 'New Quotation'}</DialogTitle>
          <DialogDescription>
            {initial
              ? 'Update services, prices or client details — totals will be recalculated and a fresh PDF will be downloaded.'
              : 'Fill in details — auto-generates branded PDF on save.'}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="rounded-lg border p-4 bg-slate-50">
            <div className="font-semibold mb-3">Client Details</div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Client Name *"><Input value={f.clientName} onChange={e => setF({ ...f, clientName: e.target.value })} required /></Field>
              <Field label="Company Name"><Input value={f.companyName} onChange={e => setF({ ...f, companyName: e.target.value })} /></Field>
              <Field label="Email"><Input type="email" value={f.clientEmail} onChange={e => setF({ ...f, clientEmail: e.target.value })} /></Field>
              <Field label="Phone"><Input value={f.clientPhone} onChange={e => setF({ ...f, clientPhone: e.target.value })} /></Field>
              <Field label="Address" className="col-span-2"><Input value={f.clientAddress} onChange={e => setF({ ...f, clientAddress: e.target.value })} /></Field>
            </div>
          </div>
          <div className="rounded-lg border p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="font-semibold">Services</div>
              <Button type="button" size="sm" variant="outline" onClick={addService}><Plus className="w-4 h-4 mr-1" />Add</Button>
            </div>
            <div className="space-y-2">
              {f.services.map((s, i) => (
                <div key={i} className="grid grid-cols-12 gap-2 items-center">
                  <Input className="col-span-3" placeholder="Service name" value={s.name} onChange={e => updateService(i, 'name', e.target.value)} />
                  <Input className="col-span-4" placeholder="Description" value={s.description} onChange={e => updateService(i, 'description', e.target.value)} />
                  <Input className="col-span-1" type="number" placeholder="Qty" value={s.qty} onChange={e => updateService(i, 'qty', e.target.value)} />
                  <Input className="col-span-2" type="number" placeholder="Price" value={s.price} onChange={e => updateService(i, 'price', e.target.value)} />
                  <div className="col-span-1 text-right text-sm font-medium">₹{((s.price || 0) * (s.qty || 1)).toLocaleString('en-IN')}</div>
                  <Button type="button" size="sm" variant="ghost" className="col-span-1" onClick={() => removeService(i)}><Trash2 className="w-4 h-4 text-red-500" /></Button>
                </div>
              ))}
            </div>
            <Separator className="my-3" />
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Switch checked={f.gstApplicable} onCheckedChange={v => setF({ ...f, gstApplicable: v })} id="gst" />
                <Label htmlFor="gst">Apply GST (18%)</Label>
              </div>
              <div className="text-right">
                <div className="text-sm">Subtotal: <span className="font-semibold">₹{subtotal.toLocaleString('en-IN')}</span></div>
                {f.gstApplicable && <div className="text-sm">GST: <span className="font-semibold">₹{gstAmount.toLocaleString('en-IN')}</span></div>}
                <div className="text-lg font-bold">Total: ₹{total.toLocaleString('en-IN')}</div>
              </div>
            </div>
          </div>
          <div className="rounded-lg border p-4 bg-slate-50">
            <div className="font-semibold mb-3">Firm & Terms</div>
            {pickerProfiles.length > 0 && (
              <div className="mb-3">
                <Field label="Branding (letterhead on the PDF)">
                  <Select value={f.brandingId || (defaultBrandingProfile(brandings) || {}).id || ''} onValueChange={pickBranding}>
                    <SelectTrigger><SelectValue placeholder="Choose a branding" /></SelectTrigger>
                    <SelectContent>
                      {pickerProfiles.map(p => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}{p.isDefault ? ' (default)' : ''}{p.archived ? ' — no longer offered' : ''} · {p.firmName}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <p className="text-xs text-slate-500 mt-1">Fills the firm details below from that letterhead. Anything you change here applies to this quotation only.</p>
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <Field label="Firm Name"><Input value={f.firmName} onChange={e => setF({ ...f, firmName: e.target.value })} /></Field>
              <Field label="Firm GSTIN"><Input value={f.firmGstin} onChange={e => setF({ ...f, firmGstin: e.target.value })} /></Field>
              <Field label="Firm Address" className="col-span-2"><Input value={f.firmAddress} onChange={e => setF({ ...f, firmAddress: e.target.value })} /></Field>
              <Field label="Firm Contact" className="col-span-2"><Input value={f.firmContact} onChange={e => setF({ ...f, firmContact: e.target.value })} /></Field>
              <Field label="Valid Until"><Input type="date" value={f.validUntil} onChange={e => setF({ ...f, validUntil: e.target.value })} /></Field>
            </div>
            <Field label="Terms & Notes" className="mt-3"><Textarea rows={3} value={f.terms} onChange={e => setF({ ...f, terms: e.target.value })} /></Field>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={saving}>
              <FileDown className="w-4 h-4 mr-2" />
              {saving ? 'Saving...' : (initial ? 'Update & Re-Generate PDF' : 'Save & Generate PDF')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function UsersView({ user }) {
  const { call } = useApi();
  const [users, setUsers] = useState([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [resetUser, setResetUser] = useState(null);
  const [permUser, setPermUser] = useState(null);
  const [orgAccessUser, setOrgAccessUser] = useState(null);
  const [removeTarget, setRemoveTarget] = useState(null);
  const [sortField, setSortField] = useState('name');
  const [sortOrder, setSortOrder] = useState('asc');

  function handleSort(field) {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  }

  const sortedUsers = useMemo(() => {
    return [...users].sort((a, b) => {
      let valA = a[sortField];
      let valB = b[sortField];
      if (valA === undefined || valA === null) valA = '';
      if (valB === undefined || valB === null) valB = '';
      if (typeof valA === 'string') {
        return sortOrder === 'asc'
          ? valA.localeCompare(valB)
          : valB.localeCompare(valA);
      } else {
        return sortOrder === 'asc'
          ? (valA > valB ? 1 : -1)
          : (valB > valA ? 1 : -1);
      }
    });
  }, [users, sortField, sortOrder]);

  async function load() {
    try { const d = await call('users'); setUsers(d.users || []); }
    catch (e) { toast.error(e.message); }
  }
  useEffect(() => { load(); }, []);
  async function del(u) {
    // Same deliberate confirmation as the Users page: show what is attached,
    // then type the email address.
    setRemoveTarget({
      id: u.id,
      name: u.name,
      email: u.email,
      memberships: [{ orgId: user.activeOrgId, name: '', role: u.role, canManage: true }],
    });
  }
  return (
    <div className="space-y-4">
      <PageHeader
        title="Staff Management"
        subtitle="Manage admin, managers and staff accounts"
        action={<Button onClick={() => { setEditing(null); setOpen(true); }}><Plus className="w-4 h-4 mr-2" />New Staff</Button>}
      />
      <Card>
        <CardContent className="pt-4">
          <Table>
            <TableHeader>
              <TableRow>
                <SortableHeader label="Name" field="name" currentField={sortField} currentOrder={sortOrder} onSort={handleSort} />
                <SortableHeader label="Email" field="email" currentField={sortField} currentOrder={sortOrder} onSort={handleSort} />
                <SortableHeader label="Role" field="role" currentField={sortField} currentOrder={sortOrder} onSort={handleSort} />
                <SortableHeader label="Created" field="createdAt" currentField={sortField} currentOrder={sortOrder} onSort={handleSort} />
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedUsers.map(u => (
                <TableRow key={u.id}>
                  <TableCell className="font-medium">{u.name}</TableCell>
                  <TableCell>{u.email}</TableCell>
                  <TableCell><Badge variant="outline" className="capitalize">{u.role}</Badge></TableCell>
                  <TableCell className="text-sm text-slate-500">{new Date(u.createdAt).toLocaleDateString()}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex gap-1 justify-end">
                      {u.role !== 'admin' && (
                        <Button size="sm" variant="ghost" onClick={() => setPermUser(u)} title="Module access"><ShieldCheck className="w-4 h-4 text-indigo-600" /></Button>
                      )}
                      {u.id !== user.id && (
                        <Button size="sm" variant="ghost" onClick={() => setOrgAccessUser(u)} title="Organization access"><Building2 className="w-4 h-4 text-emerald-600" /></Button>
                      )}
                      <Button size="sm" variant="ghost" onClick={() => setResetUser(u)} title="Reset password"><KeyRound className="w-4 h-4 text-amber-600" /></Button>
                      <Button size="sm" variant="ghost" onClick={() => { setEditing(u); setOpen(true); }}><Edit className="w-4 h-4" /></Button>
                      {u.id !== user.id && (<Button size="sm" variant="ghost" onClick={() => del(u)}><Trash2 className="w-4 h-4 text-red-500" /></Button>)}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      {open && <UserForm user={user} initial={editing} onClose={() => setOpen(false)} onSaved={() => { setOpen(false); load(); }} />}
      {resetUser && <AdminResetPasswordDialog target={resetUser} onClose={() => setResetUser(null)} />}
      {permUser && <PermissionsDialog target={permUser} onClose={() => { setPermUser(null); load(); }} />}
      {orgAccessUser && <OrgAccessDialog target={orgAccessUser} onClose={() => { setOrgAccessUser(null); load(); }} />}
      {removeTarget && (
        <RemoveUserDialog
          target={removeTarget}
          onClose={() => setRemoveTarget(null)}
          onRemoved={async () => { setRemoveTarget(null); toast.success('User removed'); load(); }}
        />
      )}
    </div>
  );
}

function AdminResetPasswordDialog({ target, onClose }) {
  const { call } = useApi();
  const [pwd, setPwd] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);
  function genRandom() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
    let s = '';
    for (let i = 0; i < 10; i++) s += chars[Math.floor(Math.random() * chars.length)];
    setPwd(s); setConfirm(s);
  }
  async function submit(e) {
    e.preventDefault();
    if (pwd.length < 6) { toast.error('Password must be at least 6 characters'); return; }
    if (pwd !== confirm) { toast.error('Passwords do not match'); return; }
    setSaving(true);
    try {
      await call(`users/${target.id}`, { method: 'PUT', body: { password: pwd } });
      toast.success(`Password reset for ${target.name}. Share new credentials securely.`);
      onClose();
    } catch (e) { toast.error(e.message); } finally { setSaving(false); }
  }
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Reset Password — {target.name}</DialogTitle>
          <DialogDescription>
            Set a new password for <strong>{target.email}</strong>. The user will need to use this new password to sign in. 
            Share it with them via a secure channel.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div className="flex justify-end">
            <Button type="button" variant="outline" size="sm" onClick={genRandom}>
              <Sparkles className="w-4 h-4 mr-1" /> Generate Random
            </Button>
          </div>
          <Field label="New Password *">
            <Input type="text" value={pwd} onChange={e => setPwd(e.target.value)} required minLength={6} placeholder="Enter or generate password" />
          </Field>
          <Field label="Confirm Password *">
            <Input type="text" value={confirm} onChange={e => setConfirm(e.target.value)} required minLength={6} />
          </Field>
          <div className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded p-2">
            ⚠️ Password is shown as plain text so you can copy and share. After this reset the user&apos;s previous password will no longer work.
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Resetting...' : 'Reset Password'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function UserForm({ user, initial, onClose, onSaved }) {
  const { call } = useApi();
  const [f, setF] = useState(() => {
    if (initial) {
      return {
        name: initial.name || '',
        email: initial.email || '',
        role: initial.role || 'staff',
        password: '',
        whatsappNumber: initial.whatsappNumber || '',
        whatsappOptIn: !!initial.whatsappOptIn,
        whatsappNotificationsEnabled: !!initial.whatsappNotificationsEnabled,
        dailyRosterEnabled: !!initial.dailyRosterEnabled,
        telegramChatId: initial.telegramChatId || '',
        telegramOptIn: !!initial.telegramOptIn,
        telegramNotificationsEnabled: !!initial.telegramNotificationsEnabled,
        telegramDailyRosterEnabled: !!initial.telegramDailyRosterEnabled,
      };
    }
    return {
      name: '',
      email: '',
      role: 'staff',
      password: '',
      whatsappNumber: '',
      whatsappOptIn: false,
      whatsappNotificationsEnabled: false,
      dailyRosterEnabled: false,
      telegramChatId: '',
      telegramOptIn: false,
      telegramNotificationsEnabled: false,
      telegramDailyRosterEnabled: false,
    };
  });
  const [saving, setSaving] = useState(false);
  const [orgsList, setOrgsList] = useState([]);
  const [loadingOrgs, setLoadingOrgs] = useState(true);
  const [selectedOrgIds, setSelectedOrgIds] = useState(() => {
    if (initial && initial.orgs) {
      return initial.orgs.map(o => o.orgId);
    }
    return user ? [user.activeOrgId] : [];
  });
  const [sendingRoster, setSendingRoster] = useState(false);

  async function sendManualRoster() {
    if (!initial?.id) {
      toast.error('Save the user first before manually generating the roster.');
      return;
    }
    if (!f.telegramChatId && !f.whatsappNumber) {
      toast.error('This user has no active channels (Telegram or WhatsApp) configured.');
      return;
    }
    setSendingRoster(true);
    try {
      const res = await call('auth/send-manual-roster', {
        method: 'POST',
        body: { targetUserId: initial.id }
      });
      if (res.ok) {
        toast.success(res.message || 'Daily roster generated and sent successfully!');
      } else {
        toast.error(res.error || 'Failed to send daily roster');
      }
    } catch (e) {
      toast.error(e.message || 'Error occurred while sending daily roster');
    } finally {
      setSendingRoster(false);
    }
  }

  useEffect(() => {
    async function fetchOrgs() {
      try {
        const data = await call('organisations?all=true');
        if (data.organisations) {
          setOrgsList(data.organisations);
        }
      } catch (e) {
        console.error('Failed to load organisations in UserForm:', e);
      } finally {
        setLoadingOrgs(false);
      }
    }
    fetchOrgs();
  }, []);

  async function submit(e) {
    e.preventDefault();
    if (selectedOrgIds.length === 0) {
      toast.error('Please select at least one organization');
      return;
    }
    setSaving(true);
    try {
      if (initial) {
        const body = {
          name: f.name,
          email: f.email,
          role: f.role,
          whatsappNumber: f.whatsappNumber || '',
          whatsappOptIn: !!f.whatsappOptIn,
          whatsappNotificationsEnabled: !!f.whatsappNotificationsEnabled,
          dailyRosterEnabled: !!f.dailyRosterEnabled,
          telegramChatId: f.telegramChatId || '',
          telegramOptIn: !!f.telegramOptIn,
          telegramNotificationsEnabled: !!f.telegramNotificationsEnabled,
          telegramDailyRosterEnabled: !!f.telegramDailyRosterEnabled,
          allowedOrgIds: selectedOrgIds
        };
        if (f.password) body.password = f.password;
        await call(`users/${initial.id}`, { method: 'PUT', body });
        toast.success('User updated');
      } else {
        if (!f.password) { toast.error('Password required'); setSaving(false); return; }
        const body = {
          ...f,
          whatsappNumber: f.whatsappNumber || '',
          whatsappOptIn: !!f.whatsappOptIn,
          whatsappNotificationsEnabled: !!f.whatsappNotificationsEnabled,
          dailyRosterEnabled: !!f.dailyRosterEnabled,
          telegramChatId: f.telegramChatId || '',
          telegramOptIn: !!f.telegramOptIn,
          telegramNotificationsEnabled: !!f.telegramNotificationsEnabled,
          telegramDailyRosterEnabled: !!f.telegramDailyRosterEnabled,
          allowedOrgIds: selectedOrgIds
        };
        await call('users', { method: 'POST', body });
        toast.success('User created');
      }
      onSaved();
    } catch (e) { toast.error(e.message); } finally { setSaving(false); }
  }
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-md w-[95vw] max-h-[90vh] overflow-y-auto p-4 sm:p-6">
        <DialogHeader><DialogTitle>{initial ? 'Edit Staff' : 'New Staff Member'}</DialogTitle></DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <Field label="Full Name *"><Input value={f.name} onChange={e => setF({ ...f, name: e.target.value })} required /></Field>
          <Field label="Email *"><Input type="email" value={f.email} onChange={e => setF({ ...f, email: e.target.value })} required /></Field>
          <Field label="Role">
            <Select value={f.role} onValueChange={v => setF({ ...f, role: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{ROLES.map(r => <SelectItem key={r} value={r} className="capitalize">{r}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
          <Field label={initial ? 'New Password (leave blank to keep)' : 'Password *'}>
            <Input type="password" value={f.password || ''} onChange={e => setF({ ...f, password: e.target.value })} />
          </Field>
          
          <Field label="WhatsApp Number (e.g. 919876543210)">
            <Input type="text" placeholder="e.g. 919876543210" value={f.whatsappNumber || ''} onChange={e => setF({ ...f, whatsappNumber: e.target.value })} />
          </Field>

          <Field label="Telegram Chat ID (e.g. 123456789)">
            <Input type="text" placeholder="e.g. 123456789" value={f.telegramChatId || ''} onChange={e => setF({ ...f, telegramChatId: e.target.value })} />
            <span className="text-[10px] text-slate-400 block mt-1">Get your Chat ID by messaging @userinfobot or adding your bot to a group.</span>
          </Field>

          <div className="space-y-2 pt-2 border-t border-slate-100">
            <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Organization Access *</div>
            {loadingOrgs ? (
              <div className="text-xs text-slate-400">Loading organizations...</div>
            ) : orgsList.length === 0 ? (
              <div className="text-xs text-red-500">No organizations found.</div>
            ) : (
              <div className="grid grid-cols-1 gap-1.5 max-h-32 overflow-y-auto border border-slate-200 rounded-md p-2.5 bg-slate-50">
                {orgsList.map(org => {
                  const checked = selectedOrgIds.includes(org.id);
                  return (
                    <label key={org.id} className="flex items-center space-x-2 text-xs cursor-pointer py-1 px-1.5 rounded hover:bg-slate-200 select-none">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => {
                          if (checked) {
                            if (selectedOrgIds.length > 1) {
                              setSelectedOrgIds(selectedOrgIds.filter(id => id !== org.id));
                            } else {
                              toast.error('At least one organization must be selected');
                            }
                          } else {
                            setSelectedOrgIds([...selectedOrgIds, org.id]);
                          }
                        }}
                        className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 h-3.5 w-3.5"
                      />
                      <span className="text-slate-700 font-medium truncate" title={org.name}>
                        {org.name}
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-100">
            <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">WhatsApp Configuration</div>
            
            <label className="flex items-center space-x-2 text-sm cursor-pointer select-none">
              <input type="checkbox" checked={!!f.whatsappOptIn} onChange={e => setF({ ...f, whatsappOptIn: e.target.checked })} className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 h-4 w-4" />
              <span className="text-slate-700 font-medium">Recipient Opt-In Confirmed</span>
            </label>
            
            <label className="flex items-center space-x-2 text-sm cursor-pointer select-none">
              <input type="checkbox" checked={!!f.whatsappNotificationsEnabled} onChange={e => setF({ ...f, whatsappNotificationsEnabled: e.target.checked })} className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 h-4 w-4" />
              <span className="text-slate-700 font-medium">Receive Task Assignment / Reassignment Alerts</span>
            </label>
            
            <label className="flex items-center space-x-2 text-sm cursor-pointer select-none">
              <input type="checkbox" checked={!!f.dailyRosterEnabled} onChange={e => setF({ ...f, dailyRosterEnabled: e.target.checked })} className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 h-4 w-4" />
              <span className="text-slate-700 font-medium">Receive Daily 9:30 AM PDF Roster</span>
            </label>
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-100">
            <div className="text-xs font-semibold text-indigo-500 uppercase tracking-wider mb-2">Telegram Configuration</div>
            
            <label className="flex items-center space-x-2 text-sm cursor-pointer select-none">
              <input type="checkbox" checked={!!f.telegramOptIn} onChange={e => setF({ ...f, telegramOptIn: e.target.checked })} className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 h-4 w-4" />
              <span className="text-slate-700 font-medium">Telegram Opt-In Confirmed</span>
            </label>
            
            <label className="flex items-center space-x-2 text-sm cursor-pointer select-none">
              <input type="checkbox" checked={!!f.telegramNotificationsEnabled} onChange={e => setF({ ...f, telegramNotificationsEnabled: e.target.checked })} className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 h-4 w-4" />
              <span className="text-slate-700 font-medium">Receive Task & Lead Alerts on Telegram</span>
            </label>
            
            <label className="flex items-center space-x-2 text-sm cursor-pointer select-none">
              <input type="checkbox" checked={!!f.telegramDailyRosterEnabled} onChange={e => setF({ ...f, telegramDailyRosterEnabled: e.target.checked })} className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 h-4 w-4" />
              <span className="text-slate-700 font-medium">Receive Daily PDF Roster on Telegram</span>
            </label>
          </div>

          {initial && (
            <div className="space-y-3 p-3 bg-slate-50 border border-slate-200/60 rounded-lg">
              <div className="text-xs font-semibold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <FileDown className="w-3.5 h-3.5 text-blue-600" /> On-Demand Roster Generator
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                Generate this staff member&apos;s daily performance & task roster PDF right now and send it to their active channels.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={sendManualRoster}
                disabled={sendingRoster}
                className="w-full text-xs font-semibold bg-white border-blue-200 text-blue-700 hover:bg-blue-50/50 flex items-center justify-center gap-1.5"
              >
                {sendingRoster ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" /> Generating & Dispatching...
                  </>
                ) : (
                  <>
                    <Send className="w-3.5 h-3.5" /> Generate & Send Roster Now
                  </>
                )}
              </Button>
            </div>
          )}

          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// =================== CALENDAR ===================
function CalendarView({ user, setView }) {
  const { call } = useApi();
  const [month, setMonth] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const [data, setData] = useState({ tasks: [], leads: [], appointments: [] });

  async function load() {
    const from = pad(month.getFullYear(), month.getMonth() + 1, 1);
    const to = pad(month.getFullYear(), month.getMonth() + 1, new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate());
    try { setData(await call(`calendar?from=${from}&to=${to}`)); } catch (e) { toast.error(e.message); }
  }
  useEffect(() => { load(); }, [month]);

  function pad(y, m, d) {
    return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }

  const firstDay = new Date(month.getFullYear(), month.getMonth(), 1).getDay();
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  const today = new Date();
  const todayStr = pad(today.getFullYear(), today.getMonth() + 1, today.getDate());

  function dateStr(d) { return pad(month.getFullYear(), month.getMonth() + 1, d); }
  function eventsFor(d) {
    const ds = dateStr(d);
    const t = data.tasks.filter(t => (t.dueDate || '').slice(0, 10) === ds);
    const l = data.leads.filter(l => (l.followUpDate || '').slice(0, 10) === ds);
    const a = (data.appointments || []).filter(a => (a.date || '').slice(0, 10) === ds);
    return { tasks: t, leads: l, appointments: a };
  }

  function statusStyle(t) {
    // Color-code task by status. Overdue (past + not done) overrides.
    const due = (t.dueDate || '').slice(0, 10);
    const isOverdue = due && due < todayStr && t.status !== 'Completed';
    if (t.status === 'Completed') return 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200 border border-emerald-200 line-through opacity-80';
    if (isOverdue) return 'bg-red-100 text-red-800 hover:bg-red-200 border border-red-300 font-semibold';
    if (t.status === 'In Progress') return 'bg-violet-100 text-violet-800 hover:bg-violet-200 border border-violet-200';
    if (t.status === 'Pending') return 'bg-amber-100 text-amber-800 hover:bg-amber-200 border border-amber-200';
    return 'bg-blue-100 text-blue-700 hover:bg-blue-200 border border-blue-200';
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Calendar"
        subtitle="Tasks & follow-ups on a monthly view"
        action={
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}><ChevronLeft className="w-4 h-4" /></Button>
            <div className="font-semibold text-lg w-40 text-center">
              {month.toLocaleString('en-IN', { month: 'long', year: 'numeric' })}
            </div>
            <Button variant="outline" size="sm" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}><ChevronRight className="w-4 h-4" /></Button>
            <Button variant="outline" size="sm" onClick={() => { const d = new Date(); setMonth(new Date(d.getFullYear(), d.getMonth(), 1)); }}>Today</Button>
          </div>
        }
      />
      <Card>
        <CardContent className="p-4">
          <div className="grid grid-cols-7 gap-1 mb-2">
            {['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(d => (
              <div key={d} className="text-center text-xs font-semibold text-slate-500 py-2">{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {cells.map((d, i) => {
              if (!d) return <div key={i} className="min-h-[100px] bg-slate-50 rounded" />;
              const ev = eventsFor(d);
              const isToday = dateStr(d) === todayStr;
              return (
                <div key={i} className={`min-h-[100px] border rounded p-1.5 ${isToday ? 'border-indigo-500 bg-indigo-50/30' : 'border-slate-200'}`}>
                  <div className={`text-xs font-bold mb-1 ${isToday ? 'text-indigo-600' : 'text-slate-700'}`}>{d}</div>
                  <div className="space-y-0.5">
                    {ev.tasks.slice(0, 3).map(t => (
                      <button
                        key={t.id}
                        onClick={() => setView('tasks', { openId: t.id })}
                        className={`w-full text-left text-[10px] px-1 py-0.5 rounded truncate transition ${statusStyle(t)}`}
                        title={`${t.title} — ${t.status}`}
                      >
                        {t.status === 'Completed' ? '✓' : t.status === 'In Progress' ? '◐' : (t.dueDate && t.dueDate.slice(0,10) < todayStr ? '⚠' : '◯')} {t.title}
                      </button>
                    ))}
                    {ev.appointments.slice(0, 2).map(a => (
                      <button key={a.id} onClick={() => setView('appointments', { openId: a.id })} className={`w-full text-left text-[10px] px-1 py-0.5 rounded truncate border ${a.type === 'client_visit' ? 'bg-amber-100 text-amber-800 border-amber-200 hover:bg-amber-200' : 'bg-indigo-100 text-indigo-800 border-indigo-200 hover:bg-indigo-200'}`} title={`Appointment: ${a.title}`}>
                        {a.type === 'client_visit' ? '🚗' : '🏢'} {a.title}
                      </button>
                    ))}
                    {ev.leads.slice(0, 2).map(l => (
                      <button key={l.id} onClick={() => setView('leads', { openId: l.id })} className="w-full text-left text-[10px] px-1 py-0.5 rounded bg-indigo-100 text-indigo-700 truncate hover:bg-indigo-200 border border-indigo-200" title={l.name}>
                        📞 {l.name}
                      </button>
                    ))}
                    {(ev.tasks.length + ev.leads.length + ev.appointments.length > 5) && (
                      <div className="text-[10px] text-slate-500">+{ev.tasks.length + ev.leads.length + ev.appointments.length - 5} more</div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="p-3">
          <div className="text-xs font-semibold text-slate-600 mb-2">Legend</div>
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-700">
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-4 h-4 rounded bg-amber-100 border border-amber-200" />
              <span>◯ Pending</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-4 h-4 rounded bg-violet-100 border border-violet-200" />
              <span>◐ In Progress</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-4 h-4 rounded bg-emerald-100 border border-emerald-200" />
              <span>✓ Completed</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-4 h-4 rounded bg-red-100 border border-red-300" />
              <span>⚠ Overdue</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-4 h-4 rounded bg-indigo-100 border border-indigo-200" />
              <span>📞 Lead follow-up</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-4 h-4 rounded border border-indigo-500 bg-indigo-50/30" />
              <span>Today</span>
            </span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// =================== CLIENTS ===================
function ClientsView({ user, setView, viewParams = {} }) {
  const { call } = useApi();
  const [clients, setClients] = useState([]);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [ledgerId, setLedgerId] = useState(null);
  const [importOpen, setImportOpen] = useState(false);

  const [page, setPage] = useState(1);
  const [totalItems, setTotalItems] = useState(0);

  async function load(currentPage = page) {
    try {
      const d = await call(`clients?page=${currentPage}&limit=25`);
      setClients(d.clients || []);
      setTotalItems(d.total || 0);
      if (viewParams.openId) setLedgerId(viewParams.openId);
    } catch (e) { toast.error(e.message); }
  }
  useEffect(() => { load(page); }, [page, viewParams.openId]);

  const [sortField, setSortField] = useState('name');
  const [sortOrder, setSortOrder] = useState('asc');

  function handleSort(field) {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  }

  const filtered = useMemo(() => {
    const res = clients.filter(c => !q || `${c.name} ${c.company} ${c.phone} ${c.email} ${c.gstin}`.toLowerCase().includes(q.toLowerCase()));
    return res.sort((a, b) => {
      let valA = a[sortField];
      let valB = b[sortField];
      if (valA === undefined || valA === null) valA = '';
      if (valB === undefined || valB === null) valB = '';
      if (typeof valA === 'string') {
        return sortOrder === 'asc'
          ? valA.localeCompare(valB)
          : valB.localeCompare(valA);
      } else {
        return sortOrder === 'asc'
          ? (valA > valB ? 1 : -1)
          : (valB > valA ? 1 : -1);
      }
    });
  }, [clients, q, sortField, sortOrder]);

  async function del(id) {
    if (!confirm('Delete this client? Invoices/payments will remain.')) return;
    try { await call(`clients/${id}`, { method: 'DELETE' }); toast.success('Deleted'); load(); }
    catch (e) { toast.error(e.message); }
  }

  function doExport() {
    const rows = filtered.map(c => ({
      Name: c.name, Company: c.company, Phone: c.phone, Email: c.email, GSTIN: c.gstin,
      OpeningBalance: c.openingBalance, AsOn: c.openingBalanceAsOn,
      Billed: c.billed, Received: c.received, NetDue: c.netDue,
    }));
    exportToExcel(rows, `clients_${new Date().toISOString().slice(0, 10)}.xlsx`);
    toast.success(`Exported ${rows.length} clients`);
  }

  const totalDue = filtered.reduce((s, c) => s + (c.netDue || 0), 0);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Clients"
        subtitle={`${filtered.length} of ${totalItems} clients • Total net due: ₹${totalDue.toLocaleString('en-IN')}`}
        action={
          <div className="flex gap-2 flex-wrap">
            <Button variant="outline" onClick={doExport}><FileSpreadsheet className="w-4 h-4 mr-2" />Export</Button>
            {user.role !== 'staff' && (
              <Button variant="outline" onClick={() => setImportOpen(true)}><Upload className="w-4 h-4 mr-2" />Import Excel</Button>
            )}
            <Button onClick={() => { setEditing(null); setOpen(true); }}><Plus className="w-4 h-4 mr-2" />New Client</Button>
          </div>
        }
      />
      <Card>
        <CardContent className="pt-4">
          <div className="relative mb-4 max-w-md">
            <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
            <Input placeholder="Search by name, company, phone, GSTIN..." className="pl-9" value={q} onChange={e => setQ(e.target.value)} />
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <SortableHeader label="Name" field="name" currentField={sortField} currentOrder={sortOrder} onSort={handleSort} />
                <SortableHeader label="Contact" field="email" currentField={sortField} currentOrder={sortOrder} onSort={handleSort} />
                <SortableHeader label="GSTIN" field="gstin" currentField={sortField} currentOrder={sortOrder} onSort={handleSort} />
                <SortableHeader label="Opening" field="openingBalance" currentField={sortField} currentOrder={sortOrder} onSort={handleSort} className="text-right" />
                <SortableHeader label="Billed" field="billed" currentField={sortField} currentOrder={sortOrder} onSort={handleSort} className="text-right" />
                <SortableHeader label="Received" field="received" currentField={sortField} currentOrder={sortOrder} onSort={handleSort} className="text-right" />
                <SortableHeader label="Net Due" field="netDue" currentField={sortField} currentOrder={sortOrder} onSort={handleSort} className="text-right" />
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map(c => (
                <TableRow key={c.id} className="hover:bg-slate-50">
                  <TableCell>
                    <button onClick={() => setLedgerId(c.id)} className="font-medium text-indigo-600 hover:underline text-left">{c.name}</button>
                    {c.company && <div className="text-xs text-slate-500">{c.company}</div>}
                  </TableCell>
                  <TableCell className="text-sm">
                    {c.phone}{c.email && <div className="text-xs text-slate-500">{c.email}</div>}
                  </TableCell>
                  <TableCell className="text-xs font-mono">{c.gstin || '-'}</TableCell>
                  <TableCell className="text-right text-sm">
                    ₹{(c.openingBalance || 0).toLocaleString('en-IN')}
                    {c.openingBalanceAsOn && <div className="text-[10px] text-slate-500">as on {c.openingBalanceAsOn}</div>}
                  </TableCell>
                  <TableCell className="text-right text-sm">₹{(c.billed || 0).toLocaleString('en-IN')}</TableCell>
                  <TableCell className="text-right text-sm text-emerald-600">₹{(c.received || 0).toLocaleString('en-IN')}</TableCell>
                  <TableCell className={`text-right font-semibold ${c.netDue > 0 ? 'text-red-600' : 'text-slate-700'}`}>
                    ₹{(c.netDue || 0).toLocaleString('en-IN')}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button size="sm" variant="ghost" onClick={() => setLedgerId(c.id)} title="View ledger"><Receipt className="w-4 h-4" /></Button>
                    <Button size="sm" variant="ghost" onClick={() => { setEditing(c); setOpen(true); }}><Edit className="w-4 h-4" /></Button>
                    {user.role === 'admin' && <Button size="sm" variant="ghost" onClick={() => del(c.id)}><Trash2 className="w-4 h-4 text-red-500" /></Button>}
                  </TableCell>
                </TableRow>
              ))}
              {!filtered.length && <TableRow><TableCell colSpan={8} className="text-center text-slate-500 py-8">No clients yet.</TableCell></TableRow>}
            </TableBody>
          </Table>
          <Pagination
            currentPage={page}
            totalItems={totalItems}
            limit={25}
            onPageChange={(p) => setPage(p)}
            className="-mx-6 -mb-6 mt-4 border-t"
          />
        </CardContent>
      </Card>
      {open && <ClientForm initial={editing} onClose={() => setOpen(false)} onSaved={() => { setOpen(false); load(); }} />}
      {ledgerId && <ClientLedger clientId={ledgerId} onClose={() => { setLedgerId(null); setView('clients', {}); load(); }} user={user} />}
      {importOpen && <ClientImportDialog onClose={() => setImportOpen(false)} onImported={() => { setImportOpen(false); load(); }} />}
    </div>
  );
}

function ClientForm({ initial, onClose, onSaved }) {
  const { call } = useApi();
  const [f, setF] = useState(initial || {
    name: '', company: '', phone: '', email: '', address: '',
    gstin: '', pan: '', openingBalance: 0,
    openingBalanceAsOn: new Date().toISOString().slice(0, 10),
    notes: '',
  });
  const [saving, setSaving] = useState(false);
  async function submit(e) {
    e.preventDefault(); setSaving(true);
    try {
      if (initial) { await call(`clients/${initial.id}`, { method: 'PUT', body: f }); toast.success('Client updated'); }
      else { await call('clients', { method: 'POST', body: f }); toast.success('Client added'); }
      onSaved();
    } catch (e) { toast.error(e.message); } finally { setSaving(false); }
  }
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-3xl w-[95vw] max-h-[90vh] overflow-y-auto p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle>{initial ? 'Edit Client' : 'New Client'}</DialogTitle>
          <DialogDescription>Setting an <strong>opening balance as on a specific date</strong> is essential for accurate net-due calculations.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid grid-cols-2 gap-3">
          <Field label="Name *"><Input value={f.name} onChange={e => setF({ ...f, name: e.target.value })} required /></Field>
          <Field label="Company"><Input value={f.company} onChange={e => setF({ ...f, company: e.target.value })} /></Field>
          <Field label="Phone"><Input value={f.phone} onChange={e => setF({ ...f, phone: e.target.value })} /></Field>
          <Field label="Email"><Input type="email" value={f.email} onChange={e => setF({ ...f, email: e.target.value })} /></Field>
          <Field label="GSTIN"><Input value={f.gstin} onChange={e => setF({ ...f, gstin: e.target.value })} /></Field>
          <Field label="PAN"><Input value={f.pan} onChange={e => setF({ ...f, pan: e.target.value })} /></Field>
          <Field label="Address" className="col-span-2"><Textarea rows={2} value={f.address} onChange={e => setF({ ...f, address: e.target.value })} /></Field>
          <div className="col-span-2 p-3 rounded-md bg-amber-50 border border-amber-200">
            <div className="text-sm font-semibold text-amber-900 mb-2">📌 Opening Balance (Carry-forward)</div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Opening Balance Amount (₹)">
                <Input type="number" step="0.01" value={f.openingBalance} onChange={e => setF({ ...f, openingBalance: e.target.value })} />
              </Field>
              <Field label="As On Date *">
                <Input type="date" value={f.openingBalanceAsOn} onChange={e => setF({ ...f, openingBalanceAsOn: e.target.value })} required />
              </Field>
            </div>
            <div className="text-xs text-amber-800 mt-2">This balance + future invoices − payments = net due owed by client.</div>
          </div>
          <Field label="Notes" className="col-span-2"><Textarea rows={2} value={f.notes} onChange={e => setF({ ...f, notes: e.target.value })} /></Field>
          <DialogFooter className="col-span-2">
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save Client'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ClientLedger({ clientId, onClose, user }) {
  const { call } = useApi();
  const [data, setData] = useState(null);
  const [payOpen, setPayOpen] = useState(false);
  const [invoiceOpen, setInvoiceOpen] = useState(false);
  const [adjOpen, setAdjOpen] = useState(false);
  const [viewInvoice, setViewInvoice] = useState(null);
  const [editInvoice, setEditInvoice] = useState(null);
  const [brandings, setBrandings] = useState([]);

  async function load() {
    try { setData(await call(`clients/${clientId}/ledger`)); } catch (e) { toast.error(e.message); }
  }

  useEffect(() => { load(); }, [clientId]);
  useEffect(() => {
    call('brandings').then(b => setBrandings(b.brandings || [])).catch(() => {});
  }, []);

  async function deleteAdj(id) {
    if (!confirm('Are you sure you want to delete this direct ledger entry?')) return;
    try {
      await call(`ledger-adjustments/${id}`, { method: 'DELETE' });
      toast.success('Ledger entry deleted');
      load();
    } catch (e) {
      toast.error(e.message);
    }
  }

  if (!data) return null;
  const c = data.client;
  const totalDebits = data.totalDebits ?? data.billed;
  const totalCredits = data.totalCredits ?? data.received;

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-4xl w-[95vw] max-h-[90vh] overflow-y-auto p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle>{c.name} — Ledger</DialogTitle>
          <DialogDescription>{c.company || 'Individual'} • {c.phone} {c.gstin ? `• GSTIN: ${c.gstin}` : ''}</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <SummaryCard label="Opening" value={c.openingBalance} subtitle={`as on ${c.openingBalanceAsOn || 'start'}`} />
          <SummaryCard label="Total Debits" value={totalDebits} subtitle={`${data.invoices.length} inv${data.debitAdjustments ? ` + ₹${data.debitAdjustments} debits` : ''}`} />
          <SummaryCard label="Total Credits" value={totalCredits} subtitle={`${data.payments.length} pay${data.creditAdjustments ? ` + ₹${data.creditAdjustments} credits` : ''}`} color="text-emerald-600" />
          <SummaryCard label="Net Due" value={data.netDue} highlight color={data.netDue > 0 ? 'text-red-600' : 'text-emerald-600'} />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setInvoiceOpen(true)} className="bg-indigo-600 hover:bg-indigo-700 text-white">
            <FilePlus className="w-4 h-4 mr-2" />Generate Invoice
          </Button>
          <Button variant="outline" className="border-amber-300 text-amber-900 bg-amber-50 hover:bg-amber-100" onClick={() => setAdjOpen(true)}>
            <PlusCircle className="w-4 h-4 mr-2 text-amber-700" />Direct Debit / Credit
          </Button>
          <Button variant="outline" onClick={() => setPayOpen(true)}>
            <Wallet className="w-4 h-4 mr-2 text-emerald-600" />Record Payment
          </Button>
          <Button variant="outline" onClick={() => exportToExcel(data.ledger, `ledger_${c.name.replace(/\s+/g,'_')}.xlsx`)}>
            <FileSpreadsheet className="w-4 h-4 mr-2" />Export Ledger
          </Button>
        </div>
        <Card>
          <CardHeader><CardTitle className="text-base">Transaction History</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Particulars</TableHead>
                  <TableHead className="text-right">Debit</TableHead>
                  <TableHead className="text-right">Credit</TableHead>
                  <TableHead className="text-right">Balance</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.ledger.map((e, i) => {
                  const invObj = e.type === 'invoice' ? (data.invoices || []).find(x => x.id === e.id) : null;
                  return (
                    <TableRow key={i}>
                      <TableCell className="text-sm whitespace-nowrap">{e.date}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2 flex-wrap">
                          {e.type === 'invoice' ? (
                            <button
                              type="button"
                              onClick={() => setViewInvoice(invObj || { id: e.id, invoiceNumber: e.label.replace('Invoice ', '') })}
                              className="text-sm font-semibold text-indigo-600 hover:text-indigo-800 hover:underline flex items-center gap-1 group text-left"
                              title="Click to view & edit invoice"
                            >
                              <span>{e.label}</span>
                            </button>
                          ) : (
                            <span className={`text-sm ${e.type === 'opening' ? 'font-semibold' : ''}`}>{e.label}</span>
                          )}
                          {e.type === 'debit_adjustment' && <Badge variant="outline" className="text-indigo-700 bg-indigo-50 border-indigo-200 text-[10px]">Direct Debit</Badge>}
                          {e.type === 'credit_adjustment' && <Badge variant="outline" className="text-emerald-700 bg-emerald-50 border-emerald-200 text-[10px]">Direct Credit</Badge>}
                        </div>
                      </TableCell>
                      <TableCell className="text-right text-sm">{e.debit > 0 ? `₹${e.debit.toLocaleString('en-IN')}` : '-'}</TableCell>
                      <TableCell className="text-right text-sm text-emerald-600">{e.credit > 0 ? `₹${e.credit.toLocaleString('en-IN')}` : '-'}</TableCell>
                      <TableCell className={`text-right font-medium ${e.balance > 0 ? 'text-red-600' : 'text-slate-700'}`}>₹{e.balance.toLocaleString('en-IN')}</TableCell>
                      <TableCell className="text-right p-1">
                        {e.type === 'invoice' && (
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2 text-xs gap-1 text-indigo-700 hover:bg-indigo-50 border border-indigo-100"
                              onClick={() => setViewInvoice(invObj || { id: e.id, invoiceNumber: e.label.replace('Invoice ', '') })}
                              title="View invoice details"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">View</span>
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2 text-xs gap-1 text-slate-700 hover:bg-slate-100 border border-slate-200"
                              onClick={() => setEditInvoice(invObj || { id: e.id, clientId, clientName: c.name })}
                              title="Edit invoice"
                            >
                              <Edit className="w-3.5 h-3.5 text-slate-600" />
                              <span className="hidden sm:inline">Edit</span>
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 w-7 p-0 text-slate-400 hover:text-indigo-600"
                              onClick={() => generateInvoicePDF(invObj || { id: e.id, invoiceNumber: e.label.replace('Invoice ', ''), clientName: c.name, total: e.debit }, resolveDocBranding(invObj || null, brandings))}
                              title="Download Invoice PDF"
                            >
                              <FileDown className="w-3.5 h-3.5" />
                            </Button>
                          </div>
                        )}
                        {e.id && (e.type === 'debit_adjustment' || e.type === 'credit_adjustment') && (user?.role === 'admin' || user?.role === 'owner' || !user?.role) && (
                          <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-slate-400 hover:text-red-600" onClick={() => deleteAdj(e.id)} title="Delete adjustment">
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {viewInvoice && (
          <InvoiceViewModal
            invoice={typeof viewInvoice === 'object' && viewInvoice.items ? viewInvoice : null}
            invoiceId={typeof viewInvoice === 'object' ? viewInvoice.id : viewInvoice}
            brandings={brandings}
            onClose={() => setViewInvoice(null)}
            onEdit={(invToEdit) => {
              setViewInvoice(null);
              setEditInvoice(invToEdit);
            }}
            onRecordPayment={() => {
              setViewInvoice(null);
              setPayOpen(true);
            }}
          />
        )}
        {editInvoice && (
          <InvoiceForm
            invoiceToEdit={editInvoice}
            clients={[c]}
            brandings={brandings}
            onClose={() => setEditInvoice(null)}
            onSaved={(inv) => {
              setEditInvoice(null);
              load();
              generateInvoicePDF(inv, resolveDocBranding(inv, brandings));
            }}
          />
        )}

        {invoiceOpen && (
          <InvoiceForm
            initialClientId={clientId}
            clients={[c]}
            brandings={brandings}
            onClose={() => setInvoiceOpen(false)}
            onSaved={(inv) => { setInvoiceOpen(false); load(); generateInvoicePDF(inv, resolveDocBranding(inv, brandings)); }}
          />
        )}
        {adjOpen && (
          <LedgerAdjustmentForm
            clientId={clientId}
            client={c}
            onClose={() => setAdjOpen(false)}
            onSaved={() => { setAdjOpen(false); load(); }}
          />
        )}
        {payOpen && (
          <PaymentForm
            clientId={clientId}
            client={c}
            invoices={data.invoices}
            onClose={() => setPayOpen(false)}
            onSaved={() => { setPayOpen(false); load(); }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function LedgerAdjustmentForm({ clientId, client, onClose, onSaved }) {
  const { call } = useApi();
  const [f, setF] = useState({
    clientId: clientId || client?.id || '',
    type: 'debit',
    amount: '',
    date: new Date().toISOString().slice(0, 10),
    description: 'Simplicity Sale',
    reference: '',
    notes: '',
  });
  const [saving, setSaving] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (!f.amount || Number(f.amount) <= 0) {
      toast.error('Please enter a valid positive amount');
      return;
    }
    setSaving(true);
    try {
      await call('ledger-adjustments', {
        method: 'POST',
        body: { ...f, amount: Number(f.amount) }
      });
      const typeLabel = f.type === 'debit' ? 'Direct Debit (+ Receivable)' : 'Direct Credit (- Receivable)';
      toast.success(`${typeLabel} entry of ₹${Number(f.amount).toLocaleString('en-IN')} saved`);
      onSaved();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-lg w-[95vw] p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle>Direct Ledger Entry (Debit / Credit)</DialogTitle>
          <DialogDescription>
            Adjust receivables for <strong>{client?.name || client?.clientName || 'Client'}</strong> directly without needing a full itemized invoice.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <Field label="Entry Type *">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-1">
              <button
                type="button"
                onClick={() => setF({ ...f, type: 'debit', description: f.description === 'Ledger Credit Discount' ? 'Simplicity Sale' : f.description || 'Simplicity Sale' })}
                className={`p-3 rounded-lg border text-left flex flex-col gap-1 transition-all ${
                  f.type === 'debit'
                    ? 'border-indigo-600 bg-indigo-50/80 text-indigo-950 font-medium shadow-sm ring-1 ring-indigo-500'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-1.5 font-semibold text-indigo-700 text-sm">
                  <PlusCircle className="w-4 h-4" />
                  <span>Debit (+ Receivable)</span>
                </div>
                <div className="text-[11px] text-slate-500 leading-snug">
                  Increases receivable balance owed by client (e.g. Simplicity Sale, Fee, Debit Note)
                </div>
              </button>

              <button
                type="button"
                onClick={() => setF({ ...f, type: 'credit', description: f.description === 'Simplicity Sale' ? 'Ledger Credit Discount' : f.description || 'Ledger Credit Discount' })}
                className={`p-3 rounded-lg border text-left flex flex-col gap-1 transition-all ${
                  f.type === 'credit'
                    ? 'border-emerald-600 bg-emerald-50/80 text-emerald-950 font-medium shadow-sm ring-1 ring-emerald-500'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-1.5 font-semibold text-emerald-700 text-sm">
                  <MinusCircle className="w-4 h-4" />
                  <span>Credit (- Receivable)</span>
                </div>
                <div className="text-[11px] text-slate-500 leading-snug">
                  Decreases receivable balance owed by client (e.g. Discount, Waiver, Credit Note)
                </div>
              </button>
            </div>
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Amount (₹) *">
              <Input
                type="number"
                step="0.01"
                placeholder="0.00"
                value={f.amount}
                onChange={e => setF({ ...f, amount: e.target.value })}
                required
              />
            </Field>

            <Field label="Entry Date *">
              <Input
                type="date"
                value={f.date}
                onChange={e => setF({ ...f, date: e.target.value })}
                required
              />
            </Field>
          </div>

          <Field label="Particulars / Description *">
            <Input
              value={f.description}
              onChange={e => setF({ ...f, description: e.target.value })}
              placeholder={f.type === 'debit' ? 'e.g. Simplicity Sale - Services' : 'e.g. Volume Discount / Waiver'}
              required
            />
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Reference / Voucher # (Optional)">
              <Input
                value={f.reference}
                onChange={e => setF({ ...f, reference: e.target.value })}
                placeholder="e.g. DB-101 or CR-202"
              />
            </Field>
            <Field label="Notes (Optional)">
              <Input
                value={f.notes}
                onChange={e => setF({ ...f, notes: e.target.value })}
                placeholder="Internal memo"
              />
            </Field>
          </div>

          <DialogFooter className="mt-4">
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button
              type="submit"
              disabled={saving}
              className={f.type === 'debit' ? 'bg-indigo-600 hover:bg-indigo-700 text-white' : 'bg-emerald-600 hover:bg-emerald-700 text-white'}
            >
              {saving ? 'Saving...' : `Save ${f.type === 'debit' ? 'Debit (+)' : 'Credit (-)'} Entry`}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function SummaryCard({ label, value, subtitle, color = 'text-slate-900', highlight }) {
  return (
    <div className={`p-3 rounded-lg border ${highlight ? 'border-indigo-500 bg-indigo-50/40' : 'bg-white'}`}>
      <div className="text-xs text-slate-500">{label}</div>
      <div className={`text-xl font-bold ${color}`}>₹{(value || 0).toLocaleString('en-IN')}</div>
      {subtitle && <div className="text-[10px] text-slate-500">{subtitle}</div>}
    </div>
  );
}

function PaymentForm({ clientId, client, invoices, onClose, onSaved }) {
  const { call } = useApi();
  const unpaid = (invoices || []).filter(i => i.status !== 'Paid');
  const [f, setF] = useState({
    clientId,
    invoiceId: '',
    amount: 0,
    mode: 'Bank',
    reference: '',
    date: new Date().toISOString().slice(0, 10),
    notes: '',
  });
  const [saving, setSaving] = useState(false);
  async function submit(e) {
    e.preventDefault(); setSaving(true);
    try {
      await call('payments', { method: 'POST', body: f });
      toast.success(`Payment of ₹${f.amount} recorded via ${f.mode}`);
      onSaved();
    } catch (e) { toast.error(e.message); } finally { setSaving(false); }
  }
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Record Payment from {client.name}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <Field label="Against Invoice (optional)">
            <Select value={f.invoiceId || 'none'} onValueChange={v => setF({ ...f, invoiceId: v === 'none' ? '' : v })}>
              <SelectTrigger><SelectValue placeholder="On account (no specific invoice)" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">On account / opening balance</SelectItem>
                {unpaid.map(i => <SelectItem key={i.id} value={i.id}>{i.invoiceNumber} — ₹{i.total.toLocaleString('en-IN')}</SelectItem>)}
              </SelectContent>
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Amount (₹) *"><Input type="number" step="0.01" value={f.amount} onChange={e => setF({ ...f, amount: e.target.value })} required /></Field>
            <Field label="Mode *">
              <Select value={f.mode} onValueChange={v => setF({ ...f, mode: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {['Cash', 'Bank', 'UPI', 'Cheque', 'Card', 'NEFT/RTGS'].map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Date *"><Input type="date" value={f.date} onChange={e => setF({ ...f, date: e.target.value })} required /></Field>
            <Field label="Reference (UTR / Cheque #)"><Input value={f.reference} onChange={e => setF({ ...f, reference: e.target.value })} /></Field>
          </div>
          <Field label="Notes"><Textarea rows={2} value={f.notes} onChange={e => setF({ ...f, notes: e.target.value })} /></Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Record Payment'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// =================== INVOICES ===================
async function generateInvoicePDF(inv, branding = {}) {
  const { default: jsPDF } = await import('jspdf');
  const autoTable = (await import('jspdf-autotable')).default;
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const accent = hexToRgb(branding.primaryColor);

  const firmName = branding.firmName || 'ABC & Associates';
  const firmAddr = branding.firmAddress || '';
  const firmContact = branding.firmContact || '';
  const firmGstin = branding.firmGstin || '';

  doc.setFillColor(accent[0], accent[1], accent[2]);
  doc.rect(0, 0, pageW, 90, 'F');
  // Logo
  if (branding.logoBase64) {
    try { doc.addImage(branding.logoBase64, 'PNG', 40, 18, 56, 56); } catch {}
  }
  doc.setTextColor(255); doc.setFont('helvetica', 'bold'); doc.setFontSize(20);
  doc.text(firmName, branding.logoBase64 ? 108 : 40, 40);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9);
  doc.text(firmAddr, branding.logoBase64 ? 108 : 40, 56);
  doc.text(firmContact, branding.logoBase64 ? 108 : 40, 70);
  if (firmGstin) doc.text(`GSTIN: ${firmGstin}`, branding.logoBase64 ? 108 : 40, 82);

  doc.setTextColor(accent[0], accent[1], accent[2]); doc.setFont('helvetica', 'bold'); doc.setFontSize(22);
  doc.text('TAX INVOICE', pageW - 40, 130, { align: 'right' });
  doc.setFont('helvetica', 'normal'); doc.setFontSize(10);
  doc.text(`No: ${inv.invoiceNumber}`, pageW - 40, 148, { align: 'right' });
  doc.text(`Date: ${new Date(inv.createdAt).toLocaleDateString('en-IN')}`, pageW - 40, 162, { align: 'right' });
  if (inv.dueDate) doc.text(`Due: ${new Date(inv.dueDate).toLocaleDateString('en-IN')}`, pageW - 40, 176, { align: 'right' });

  doc.setFont('helvetica', 'bold'); doc.setFontSize(11);
  doc.text('BILL TO', 40, 130);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(10);
  let y = 148;
  doc.text(inv.clientName, 40, y); y += 14;
  if (inv.companyName) { doc.text(inv.companyName, 40, y); y += 14; }
  if (inv.clientAddress) {
    const lines = doc.splitTextToSize(inv.clientAddress, 240);
    doc.text(lines, 40, y); y += lines.length * 14;
  }
  if (inv.clientGstin) { doc.text(`GSTIN: ${inv.clientGstin}`, 40, y); y += 14; }

  const rows = (inv.items || []).map((s, i) => [
    i + 1, s.name, s.description || '-', String(s.qty || 1),
    `INR ${Number(s.rate).toLocaleString('en-IN')}`,
    `INR ${(Number(s.rate) * Number(s.qty || 1)).toLocaleString('en-IN')}`,
  ]);
  autoTable(doc, {
    startY: Math.max(y + 10, 220),
    head: [['#', 'Item', 'Description', 'Qty', 'Rate', 'Amount']],
    body: rows,
    theme: 'striped',
    headStyles: { fillColor: accent, textColor: 255, fontStyle: 'bold' },
    styles: { fontSize: 9, cellPadding: 6 },
    columnStyles: { 0: { cellWidth: 28 }, 3: { halign: 'center', cellWidth: 40 }, 4: { halign: 'right', cellWidth: 80 }, 5: { halign: 'right', cellWidth: 90 } },
  });

  let endY = doc.lastAutoTable.finalY + 10;
  const boxX = pageW - 240;
  doc.setFontSize(10); doc.setFont('helvetica', 'normal');
  doc.text('Subtotal:', boxX, endY + 14);
  doc.text(`INR ${inv.subtotal.toLocaleString('en-IN')}`, pageW - 40, endY + 14, { align: 'right' });
  if (inv.gstApplicable) {
    doc.text('GST (18%):', boxX, endY + 30);
    doc.text(`INR ${inv.gstAmount.toLocaleString('en-IN')}`, pageW - 40, endY + 30, { align: 'right' });
    endY += 16;
  }
  doc.setLineWidth(1); doc.line(boxX, endY + 36, pageW - 40, endY + 36);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(12);
  doc.text('TOTAL:', boxX, endY + 52);
  doc.text(`INR ${inv.total.toLocaleString('en-IN')}`, pageW - 40, endY + 52, { align: 'right' });

  if (inv.paidAmount !== undefined && inv.paidAmount > 0) {
    doc.setFont('helvetica', 'normal'); doc.setFontSize(10);
    doc.text('Paid:', boxX, endY + 70);
    doc.text(`INR ${inv.paidAmount.toLocaleString('en-IN')}`, pageW - 40, endY + 70, { align: 'right' });
    doc.setFont('helvetica', 'bold'); doc.setTextColor(220, 0, 0);
    doc.text('Balance Due:', boxX, endY + 86);
    doc.text(`INR ${inv.dueAmount.toLocaleString('en-IN')}`, pageW - 40, endY + 86, { align: 'right' });
    doc.setTextColor(accent[0], accent[1], accent[2]);
    endY += 32;
  }

  // Bank details
  if (branding.bankName || branding.upiId) {
    doc.setFont('helvetica', 'bold'); doc.setFontSize(10);
    doc.text('Payment Details', 40, endY + 80);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9);
    let by = endY + 96;
    if (branding.bankName) { doc.text(`Bank: ${branding.bankName}`, 40, by); by += 12; }
    if (branding.bankAccount) { doc.text(`A/c: ${branding.bankAccount}`, 40, by); by += 12; }
    if (branding.bankIfsc) { doc.text(`IFSC: ${branding.bankIfsc}`, 40, by); by += 12; }
    if (branding.upiId) { doc.text(`UPI: ${branding.upiId}`, 40, by); by += 12; }
  }

  if (inv.notes) {
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9);
    const wrapped = doc.splitTextToSize(`Notes: ${inv.notes}`, pageW - 80);
    doc.text(wrapped, 40, endY + 160);
  }
  const ph = doc.internal.pageSize.getHeight();
  doc.setDrawColor(200); doc.line(40, ph - 60, pageW - 40, ph - 60);
  doc.setFontSize(8); doc.setTextColor(100);
  doc.text(branding.footerText || 'This is a computer-generated invoice.', pageW / 2, ph - 42, { align: 'center' });

  doc.save(`${inv.invoiceNumber}_${inv.clientName.replace(/\s+/g, '_')}.pdf`);
}

function InvoicesView({ user, viewParams = {}, setView }) {
  const { call } = useApi();
  const [invoices, setInvoices] = useState([]);
  const [clients, setClients] = useState([]);
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState(viewParams.status || 'all');
  const [open, setOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(null);
  const [viewInvoiceModal, setViewInvoiceModal] = useState(null);
  const [editInvoiceModal, setEditInvoiceModal] = useState(null);
  const [brandings, setBrandings] = useState([]);

  const [page, setPage] = useState(1);
  const [totalItems, setTotalItems] = useState(0);

  async function load(currentPage = page) {
    try {
      let url = `invoices?page=${currentPage}&limit=25`;
      if (statusFilter !== 'all') url += `&status=${statusFilter}`;

      const [i, c, b] = await Promise.all([call(url), call('clients'), call('brandings')]);
      setInvoices(i.invoices || []); setClients(c.clients || []); setBrandings(b.brandings || []);
      setTotalItems(i.total || 0);

      if (viewParams.openId) {
        let f = (i.invoices || []).find(x => x.id === viewParams.openId);
        if (f) {
          setViewInvoiceModal(f);
        } else {
          try {
            const res = await call(`invoices?id=${viewParams.openId}`);
            if (res.invoices && res.invoices[0]) {
              setViewInvoiceModal(res.invoices[0]);
            }
          } catch {}
        }
      }
    } catch (e) { toast.error(e.message); }
  }

  // Reset page when filter changes
  useEffect(() => {
    setPage(1);
  }, [statusFilter]);

  // Load when page, statusFilter, or openId changes
  useEffect(() => {
    load(page);
  }, [page, statusFilter, viewParams.openId]);
  useEffect(() => { if (viewParams.status) setStatusFilter(viewParams.status); }, [viewParams.status]);

  const [sortField, setSortField] = useState('invoiceNumber');
  const [sortOrder, setSortOrder] = useState('desc');

  function handleSort(field) {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  }

  const filtered = useMemo(() => {
    const res = invoices.filter(i =>
      (statusFilter === 'all' || i.status === statusFilter) &&
      (!q || `${i.invoiceNumber} ${i.clientName} ${i.companyName}`.toLowerCase().includes(q.toLowerCase()))
    );
    return res.sort((a, b) => {
      let valA = a[sortField];
      let valB = b[sortField];
      if (valA === undefined || valA === null) valA = '';
      if (valB === undefined || valB === null) valB = '';
      if (typeof valA === 'string') {
        return sortOrder === 'asc'
          ? valA.localeCompare(valB)
          : valB.localeCompare(valA);
      } else {
        return sortOrder === 'asc'
          ? (valA > valB ? 1 : -1)
          : (valB > valA ? 1 : -1);
      }
    });
  }, [invoices, q, statusFilter, sortField, sortOrder]);

  async function del(id) {
    if (!confirm('Delete invoice?')) return;
    try { await call(`invoices/${id}`, { method: 'DELETE' }); toast.success('Deleted'); load(); }
    catch (e) { toast.error(e.message); }
  }
  function doExport() {
    const rows = filtered.map(i => ({
      Number: i.invoiceNumber, Client: i.clientName, Company: i.companyName,
      Subtotal: i.subtotal, GST: i.gstAmount, Total: i.total, Paid: i.paidAmount, Due: i.dueAmount,
      Status: i.status, DueDate: i.dueDate, CreatedAt: i.createdAt,
    }));
    exportToExcel(rows, `invoices_${new Date().toISOString().slice(0, 10)}.xlsx`);
    toast.success(`Exported ${rows.length} invoices`);
  }

  const totalDue = filtered.reduce((s, i) => s + (i.dueAmount || 0), 0);
  const totalBilled = filtered.reduce((s, i) => s + (i.total || 0), 0);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Invoices"
        subtitle={`${filtered.length} of ${totalItems} invoices • Billed: ₹${totalBilled.toLocaleString('en-IN')} • Due: ₹${totalDue.toLocaleString('en-IN')}`}
        action={
          <div className="flex gap-2">
            <Button variant="outline" onClick={doExport}><FileSpreadsheet className="w-4 h-4 mr-2" />Export</Button>
            <Button onClick={() => setOpen(true)}><Plus className="w-4 h-4 mr-2" />New Invoice</Button>
          </div>
        }
      />
      <Card>
        <CardContent className="pt-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-4">
            <div className="relative md:col-span-2">
              <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
              <Input placeholder="Search invoice # or client..." className="pl-9" value={q} onChange={e => setQ(e.target.value)} />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                {['Unpaid','Partial','Paid'].map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <SortableHeader label="Invoice #" field="invoiceNumber" currentField={sortField} currentOrder={sortOrder} onSort={handleSort} />
                <SortableHeader label="Client" field="clientName" currentField={sortField} currentOrder={sortOrder} onSort={handleSort} />
                <SortableHeader label="Due Date" field="dueDate" currentField={sortField} currentOrder={sortOrder} onSort={handleSort} />
                <SortableHeader label="Total" field="total" currentField={sortField} currentOrder={sortOrder} onSort={handleSort} className="text-right" />
                <SortableHeader label="Paid" field="paidAmount" currentField={sortField} currentOrder={sortOrder} onSort={handleSort} className="text-right" />
                <SortableHeader label="Due" field="dueAmount" currentField={sortField} currentOrder={sortOrder} onSort={handleSort} className="text-right" />
                <SortableHeader label="Status" field="status" currentField={sortField} currentOrder={sortOrder} onSort={handleSort} />
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map(i => (
                <TableRow key={i.id} className="hover:bg-slate-50">
                  <TableCell className="font-mono text-sm">
                    <button onClick={() => setViewInvoiceModal(i)} className="text-indigo-600 font-semibold hover:underline">{i.invoiceNumber}</button>
                  </TableCell>
                  <TableCell>
                    <button onClick={() => setView && setView('clients', { openId: i.clientId })} className="font-medium text-indigo-600 hover:underline text-left">{i.clientName}</button>
                    {i.companyName && <div className="text-xs text-slate-500">{i.companyName}</div>}
                  </TableCell>
                  <TableCell className="text-sm">{i.dueDate || '-'}</TableCell>
                  <TableCell className="text-right text-sm">₹{i.total.toLocaleString('en-IN')}</TableCell>
                  <TableCell className="text-right text-sm text-emerald-600">₹{(i.paidAmount || 0).toLocaleString('en-IN')}</TableCell>
                  <TableCell className="text-right font-semibold text-red-600">₹{(i.dueAmount || 0).toLocaleString('en-IN')}</TableCell>
                  <TableCell>
                    <span className={`text-xs px-2 py-1 rounded-full font-medium ${
                      i.status === 'Paid' ? 'bg-emerald-100 text-emerald-700' :
                      i.status === 'Partial' ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700'
                    }`}>{i.status}</span>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button size="sm" variant="ghost" onClick={() => setViewInvoiceModal(i)} title="View"><Eye className="w-4 h-4 text-indigo-600" /></Button>
                    <Button size="sm" variant="ghost" onClick={() => setEditInvoiceModal(i)} title="Edit"><Edit className="w-4 h-4 text-slate-600" /></Button>
                    <Button size="sm" variant="ghost" onClick={() => generateInvoicePDF(i, resolveDocBranding(i, brandings))} title="PDF"><FileDown className="w-4 h-4 text-slate-600" /></Button>
                    {i.status !== 'Paid' && (
                      <Button size="sm" variant="ghost" onClick={() => setPayOpen(i)} title="Record payment"><Wallet className="w-4 h-4 text-emerald-600" /></Button>
                    )}
                    {user.role === 'admin' && <Button size="sm" variant="ghost" onClick={() => del(i.id)}><Trash2 className="w-4 h-4 text-red-500" /></Button>}
                  </TableCell>
                </TableRow>
              ))}
              {!filtered.length && <TableRow><TableCell colSpan={8} className="text-center text-slate-500 py-8">No invoices yet.</TableCell></TableRow>}
            </TableBody>
          </Table>
          <Pagination
            currentPage={page}
            totalItems={totalItems}
            limit={25}
            onPageChange={(p) => setPage(p)}
            className="-mx-6 -mb-6 mt-4 border-t"
          />
        </CardContent>
      </Card>
      {viewInvoiceModal && (
        <InvoiceViewModal
          invoice={viewInvoiceModal}
          brandings={brandings}
          onClose={() => setViewInvoiceModal(null)}
          onEdit={(inv) => { setViewInvoiceModal(null); setEditInvoiceModal(inv); }}
          onRecordPayment={(inv) => { setViewInvoiceModal(null); setPayOpen(inv); }}
        />
      )}
      {editInvoiceModal && (
        <InvoiceForm
          invoiceToEdit={editInvoiceModal}
          clients={clients}
          brandings={brandings}
          onClose={() => setEditInvoiceModal(null)}
          onSaved={(inv) => { setEditInvoiceModal(null); load(); generateInvoicePDF(inv, resolveDocBranding(inv, brandings)); }}
        />
      )}
      {open && <InvoiceForm clients={clients} brandings={brandings} onClose={() => setOpen(false)} onSaved={(inv) => { setOpen(false); load(); generateInvoicePDF(inv, resolveDocBranding(inv, brandings)); }} />}
      {payOpen && <PaymentForm clientId={payOpen.clientId} client={{ name: payOpen.clientName }} invoices={[payOpen]} onClose={() => { setPayOpen(null); setView('invoices', {}); }} onSaved={() => { setPayOpen(null); setView('invoices', {}); load(); }} />}
    </div>
  );
}

function InvoiceViewModal({ invoiceId, invoice: initialInvoice, brandings = [], onClose, onEdit, onRecordPayment }) {
  const { call } = useApi();
  const [inv, setInv] = useState(initialInvoice || null);
  const [loading, setLoading] = useState(!initialInvoice || !initialInvoice.items);

  useEffect(() => {
    async function fetchInv() {
      const id = invoiceId || initialInvoice?.id;
      if (!id) return;
      try {
        const res = await call(`invoices/${id}`);
        if (res.invoice) setInv(res.invoice);
      } catch (e) {
        toast.error(e.message);
      } finally {
        setLoading(false);
      }
    }
    fetchInv();
  }, [invoiceId, initialInvoice]);

  if (loading) {
    return (
      <Dialog open onOpenChange={onClose}>
        <DialogContent className="max-w-xl w-[95vw] p-8 text-center">
          <Loader2 className="w-8 h-8 animate-spin mx-auto text-indigo-600 mb-2" />
          <p className="text-sm text-slate-500 font-medium">Loading invoice details...</p>
        </DialogContent>
      </Dialog>
    );
  }

  if (!inv) return null;

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-3xl w-[95vw] max-h-[90vh] overflow-y-auto p-4 sm:p-6">
        <DialogHeader className="border-b pb-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <DialogTitle className="text-xl font-bold font-mono text-slate-900">{inv.invoiceNumber}</DialogTitle>
              <Badge className={`text-xs ${
                inv.status === 'Paid' ? 'bg-emerald-100 text-emerald-800 border-emerald-300' :
                inv.status === 'Partial' ? 'bg-amber-100 text-amber-800 border-amber-300' : 'bg-red-100 text-red-800 border-red-300'
              }`}>
                {inv.status || 'Unpaid'}
              </Badge>
            </div>
            <div className="text-xs text-slate-500">
              Date: <span className="font-medium text-slate-700">{inv.createdAt ? inv.createdAt.slice(0, 10) : inv.date || '-'}</span>
              {inv.dueDate ? ` • Due: ${inv.dueDate}` : ''}
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4 my-2">
          {/* Client Details */}
          <div className="p-3.5 rounded-lg border bg-slate-50/80 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div>
              <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1">Billed To</div>
              <div className="font-semibold text-slate-900">{inv.clientName}</div>
              {inv.companyName && <div className="text-slate-600 text-xs">{inv.companyName}</div>}
              {inv.clientGstin && <div className="text-slate-500 text-xs mt-0.5">GSTIN: {inv.clientGstin}</div>}
            </div>
            {inv.clientAddress && (
              <div>
                <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1">Address</div>
                <div className="text-slate-600 text-xs whitespace-pre-line">{inv.clientAddress}</div>
              </div>
            )}
          </div>

          {/* Line Items Table */}
          <div className="border rounded-lg overflow-hidden">
            <Table>
              <TableHeader className="bg-slate-100">
                <TableRow>
                  <TableHead className="font-semibold text-xs">Item</TableHead>
                  <TableHead className="font-semibold text-xs">Description</TableHead>
                  <TableHead className="text-right font-semibold text-xs">Qty</TableHead>
                  <TableHead className="text-right font-semibold text-xs">Rate</TableHead>
                  <TableHead className="text-right font-semibold text-xs">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(inv.items || []).map((it, idx) => (
                  <TableRow key={idx}>
                    <TableCell className="font-medium text-sm">{it.name || 'Service / Product'}</TableCell>
                    <TableCell className="text-xs text-slate-500">{it.description || '-'}</TableCell>
                    <TableCell className="text-right text-sm">{it.qty || 1}</TableCell>
                    <TableCell className="text-right text-sm">₹{(Number(it.rate) || 0).toLocaleString('en-IN')}</TableCell>
                    <TableCell className="text-right text-sm font-medium">₹{((Number(it.rate) || 0) * (Number(it.qty) || 1)).toLocaleString('en-IN')}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {/* Totals Summary */}
          <div className="flex justify-end border-t pt-3">
            <div className="w-full sm:w-64 space-y-1.5 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal:</span>
                <span className="font-medium">₹{(inv.subtotal || 0).toLocaleString('en-IN')}</span>
              </div>
              {inv.gstApplicable && (
                <div className="flex justify-between text-slate-600">
                  <span>GST (18%):</span>
                  <span className="font-medium">₹{(inv.gstAmount || 0).toLocaleString('en-IN')}</span>
                </div>
              )}
              <div className="flex justify-between text-base font-bold text-slate-900 pt-1 border-t">
                <span>Total Amount:</span>
                <span>₹{(inv.total || 0).toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between text-emerald-600 text-xs pt-1">
                <span>Paid Amount:</span>
                <span className="font-semibold">₹{(inv.paidAmount || 0).toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between text-red-600 font-semibold text-sm pt-1 border-t">
                <span>Balance Due:</span>
                <span>₹{(inv.dueAmount ?? (inv.total - (inv.paidAmount || 0))).toLocaleString('en-IN')}</span>
              </div>
            </div>
          </div>

          {inv.notes && (
            <div className="p-3 bg-amber-50/50 rounded-lg border border-amber-200 text-xs text-amber-900">
              <span className="font-semibold">Notes: </span>{inv.notes}
            </div>
          )}
        </div>

        <DialogFooter className="flex flex-wrap gap-2 sm:justify-between items-center border-t pt-3">
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => generateInvoicePDF(inv, resolveDocBranding(inv, brandings))}>
              <FileDown className="w-4 h-4 mr-2 text-indigo-600" />Download PDF
            </Button>
            <span className="hidden text-[11px] text-slate-400 sm:inline">
              Letterhead: {resolveDocBranding(inv, brandings).name}
            </span>
          </div>

          <div className="flex gap-2">
            {inv.status !== 'Paid' && onRecordPayment && (
              <Button variant="outline" size="sm" onClick={() => onRecordPayment(inv)} className="text-emerald-700 border-emerald-200 bg-emerald-50 hover:bg-emerald-100">
                <Wallet className="w-4 h-4 mr-2 text-emerald-600" />Record Payment
              </Button>
            )}
            {onEdit && (
              <Button size="sm" onClick={() => onEdit(inv)} className="bg-indigo-600 hover:bg-indigo-700 text-white">
                <Edit className="w-4 h-4 mr-2" />Edit Invoice
              </Button>
            )}
            <Button variant="ghost" size="sm" onClick={onClose}>Close</Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function InvoiceForm({ clients = [], brandings = [], initialClientId, invoiceToEdit, onClose, onSaved }) {
  const { call } = useApi();
  const [clientList, setClientList] = useState(clients || []);
  const startProfile = defaultBrandingProfile(brandings);
  const [f, setF] = useState({
    id: invoiceToEdit?.id,
    invoiceNumber: invoiceToEdit?.invoiceNumber,
    brandingId: invoiceToEdit?.brandingId || (startProfile ? startProfile.id : ''),
    clientId: invoiceToEdit?.clientId || initialClientId || '',
    clientName: invoiceToEdit?.clientName || '',
    companyName: invoiceToEdit?.companyName || '',
    clientAddress: invoiceToEdit?.clientAddress || '',
    clientGstin: invoiceToEdit?.clientGstin || '',
    items: invoiceToEdit?.items && invoiceToEdit.items.length ? invoiceToEdit.items : [{ name: '', description: '', qty: 1, rate: 0 }],
    gstApplicable: invoiceToEdit?.gstApplicable !== undefined ? invoiceToEdit.gstApplicable : true,
    dueDate: invoiceToEdit?.dueDate || new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10),
    notes: invoiceToEdit?.notes || '',
  });
  const [saving, setSaving] = useState(false);

  function pickClientObj(c) {
    if (!c) return;
    setF(prev => ({
      ...prev,
      clientId: c.id,
      clientName: c.name || c.clientName || '',
      companyName: c.company || c.companyName || '',
      clientAddress: c.address || c.clientAddress || '',
      clientGstin: c.gstin || c.clientGstin || ''
    }));
  }

  useEffect(() => {
    async function init() {
      let list = clients || [];
      if (!list.length) {
        try {
          const res = await call('clients');
          list = res.clients || res.data || [];
          setClientList(list);
        } catch (e) {}
      } else {
        setClientList(list);
      }

      if (invoiceToEdit) {
        setF({
          id: invoiceToEdit.id,
          invoiceNumber: invoiceToEdit.invoiceNumber,
          brandingId: invoiceToEdit.brandingId || (startProfile ? startProfile.id : ''),
          clientId: invoiceToEdit.clientId || initialClientId || '',
          clientName: invoiceToEdit.clientName || '',
          companyName: invoiceToEdit.companyName || '',
          clientAddress: invoiceToEdit.clientAddress || '',
          clientGstin: invoiceToEdit.clientGstin || '',
          items: invoiceToEdit.items && invoiceToEdit.items.length ? invoiceToEdit.items : [{ name: '', description: '', qty: 1, rate: 0 }],
          gstApplicable: invoiceToEdit.gstApplicable !== undefined ? invoiceToEdit.gstApplicable : true,
          dueDate: invoiceToEdit.dueDate || new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10),
          notes: invoiceToEdit.notes || '',
        });
      } else if (initialClientId) {
        const c = list.find(x => x.id === initialClientId);
        if (c) {
          pickClientObj(c);
        } else {
          try {
            const res = await call(`clients/${initialClientId}`);
            if (res.client) pickClientObj(res.client);
          } catch (e) {}
        }
      }
    }
    init();
  }, [initialClientId, invoiceToEdit]);

  function pickClient(id) {
    const c = clientList.find(x => x.id === id);
    if (!c) return;
    pickClientObj(c);
  }
  function updateItem(i, k, v) { const arr = [...f.items]; arr[i] = { ...arr[i], [k]: v }; setF({ ...f, items: arr }); }
  function addItem() { setF({ ...f, items: [...f.items, { name: '', description: '', qty: 1, rate: 0 }] }); }
  function removeItem(i) { setF({ ...f, items: f.items.filter((_, x) => x !== i) }); }

  const subtotal = f.items.reduce((s, it) => s + (Number(it.rate) || 0) * (Number(it.qty) || 1), 0);
  const gstAmount = f.gstApplicable ? +(subtotal * 0.18).toFixed(2) : 0;
  const total = +(subtotal + gstAmount).toFixed(2);

  const pickerProfiles = (() => {
    const active = activeBrandingProfiles(brandings);
    const current = f.brandingId ? (brandings || []).find(b => b.id === f.brandingId) : null;
    return current && !active.some(b => b.id === current.id) ? [...active, current] : active;
  })();
  const invoiceBrandingPreview = resolveDocBranding(
    { brandingId: f.brandingId, brandingSnapshot: invoiceToEdit && invoiceToEdit.brandingId === f.brandingId ? invoiceToEdit.brandingSnapshot : null },
    brandings
  );

  async function submit(e) {
    e.preventDefault();
    if (!f.clientName) { toast.error('Select or enter client'); return; }
    setSaving(true);
    try {
      let savedInv;
      if (f.id) {
        const res = await call(`invoices/${f.id}`, { method: 'PUT', body: f });
        savedInv = res.invoice || { ...f, subtotal, gstAmount, total };
        toast.success(`Invoice ${f.invoiceNumber || ''} updated!`);
      } else {
        const d = await call('invoices', { method: 'POST', body: f });
        savedInv = d.invoice;
        toast.success(`Invoice ${savedInv.invoiceNumber} created!`);
      }
      onSaved(savedInv);
    } catch (e) { toast.error(e.message); } finally { setSaving(false); }
  }
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-4xl w-[95vw] max-h-[90vh] overflow-y-auto p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle>{f.id ? `Edit Invoice (${f.invoiceNumber || 'Draft'})` : 'New Invoice'}</DialogTitle>
          <DialogDescription>
            {f.id ? 'Update client details, line items, or due date. Ledger entries update automatically.' : 'Auto-numbered. PDF generates instantly on save with your branding.'}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="rounded-lg border p-4 bg-slate-50">
            <div className="font-semibold mb-3">Client</div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Select Existing Client">
                <Select value={f.clientId || 'new'} onValueChange={v => v !== 'new' && pickClient(v)}>
                  <SelectTrigger><SelectValue placeholder="Pick a client..." /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="new">+ New / Manual Entry</SelectItem>
                    {clientList.map(c => <SelectItem key={c.id} value={c.id}>{c.name}{c.company ? ` (${c.company})` : ''}</SelectItem>)}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="GSTIN"><Input value={f.clientGstin} onChange={e => setF({ ...f, clientGstin: e.target.value })} /></Field>
              <Field label="Client Name *"><Input value={f.clientName} onChange={e => setF({ ...f, clientName: e.target.value })} required /></Field>
              <Field label="Company"><Input value={f.companyName} onChange={e => setF({ ...f, companyName: e.target.value })} /></Field>
              <Field label="Address" className="col-span-2"><Textarea rows={2} value={f.clientAddress} onChange={e => setF({ ...f, clientAddress: e.target.value })} /></Field>
            </div>
          </div>
          <div className="rounded-lg border p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="font-semibold">Line Items</div>
              <Button type="button" size="sm" variant="outline" onClick={addItem}><Plus className="w-4 h-4 mr-1" />Add</Button>
            </div>
            <div className="space-y-2">
              {f.items.map((s, i) => (
                <div key={i} className="grid grid-cols-12 gap-2 items-center">
                  <Input className="col-span-3" placeholder="Item" value={s.name} onChange={e => updateItem(i, 'name', e.target.value)} />
                  <Input className="col-span-4" placeholder="Description" value={s.description} onChange={e => updateItem(i, 'description', e.target.value)} />
                  <Input className="col-span-1" type="number" placeholder="Qty" value={s.qty} onChange={e => updateItem(i, 'qty', e.target.value)} />
                  <Input className="col-span-2" type="number" placeholder="Rate" value={s.rate} onChange={e => updateItem(i, 'rate', e.target.value)} />
                  <div className="col-span-1 text-right text-sm font-medium">₹{((s.rate || 0) * (s.qty || 1)).toLocaleString('en-IN')}</div>
                  <Button type="button" size="sm" variant="ghost" className="col-span-1" onClick={() => removeItem(i)}><Trash2 className="w-4 h-4 text-red-500" /></Button>
                </div>
              ))}
            </div>
            <Separator className="my-3" />
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Switch checked={f.gstApplicable} onCheckedChange={v => setF({ ...f, gstApplicable: v })} id="gst-inv" />
                <Label htmlFor="gst-inv">Apply GST (18%)</Label>
              </div>
              <div className="text-right">
                <div className="text-sm">Subtotal: <span className="font-semibold">₹{subtotal.toLocaleString('en-IN')}</span></div>
                {f.gstApplicable && <div className="text-sm">GST: <span className="font-semibold">₹{gstAmount.toLocaleString('en-IN')}</span></div>}
                <div className="text-lg font-bold">Total: ₹{total.toLocaleString('en-IN')}</div>
              </div>
            </div>
          </div>
          <div className="rounded-lg border p-4 bg-slate-50">
            <div className="font-semibold mb-3">Branding</div>
            {pickerProfiles.length > 0 ? (
              <>
                <Field label="Letterhead on the PDF">
                  <Select value={f.brandingId || (defaultBrandingProfile(brandings) || {}).id || ''} onValueChange={v => setF({ ...f, brandingId: v })}>
                    <SelectTrigger><SelectValue placeholder="Choose a branding" /></SelectTrigger>
                    <SelectContent>
                      {pickerProfiles.map(p => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}{p.isDefault ? ' (default)' : ''}{p.archived ? ' — no longer offered' : ''} · {p.firmName}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <p className="text-xs text-slate-500 mt-1">
                  Prints {invoiceBrandingPreview.firmName}
                  {invoiceBrandingPreview.firmGstin ? ` · GSTIN ${invoiceBrandingPreview.firmGstin}` : ''}
                  {invoiceBrandingPreview.bankName ? ` · Bank ${invoiceBrandingPreview.bankName}` : ''}
                </p>
              </>
            ) : (
              <p className="text-xs text-slate-500">No branding set up yet. Add one under Branding in the sidebar.</p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Due Date"><Input type="date" value={f.dueDate} onChange={e => setF({ ...f, dueDate: e.target.value })} /></Field>
            <Field label="Notes"><Input value={f.notes} onChange={e => setF({ ...f, notes: e.target.value })} placeholder="Optional notes for invoice" /></Field>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={saving}><FileDown className="w-4 h-4 mr-2" />{saving ? 'Saving...' : 'Save & Generate PDF'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// =================== BRANDING ===================
// Several letterheads per organisation. An invoice or quotation picks one when
// it is created and keeps it, so reprinting an old document never changes the
// name, address or GSTIN it was issued under.
function BrandingView({ user }) {
  const { call } = useApi();
  const [profiles, setProfiles] = useState(null);
  const [defaultId, setDefaultId] = useState(null);
  const [editing, setEditing] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const d = await call('brandings');
      setProfiles(d.brandings || []);
      setDefaultId(d.defaultBrandingId || null);
      setLoadError('');
    } catch (e) {
      setLoadError(e.message || 'Could not load branding');
      setProfiles([]);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { load(); }, []);

  async function makeDefault(p) {
    setBusyId(p.id);
    try {
      await call(`brandings/${p.id}`, { method: 'PUT', body: { isDefault: true } });
      toast.success(`"${p.name}" is now the default for new invoices and quotations`);
      await load();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusyId(null);
    }
  }

  const list = profiles || [];
  const active = activeBrandingProfiles(list);
  const archived = list.filter(p => p.archived);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Branding"
        subtitle="Letterheads for invoices and quotations. Each organisation keeps its own list."
        action={
          <Button onClick={() => setEditing({ create: true })}>
            <Plus className="w-4 h-4 mr-2" /> New branding
          </Button>
        }
      />

      <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 p-3 text-xs text-indigo-900 dark:border-indigo-900/50 dark:bg-indigo-950/30 dark:text-indigo-200">
        <div className="flex items-start gap-2">
          <Sparkles className="w-4 h-4 mt-0.5 shrink-0" />
          <div>
            <span className="font-semibold">One branding is the default</span> for new invoices and quotations, and you can pick a
            different one on any document. A document that has already been issued keeps the letterhead it went out with, even if
            you change the default later.
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <span className="text-xs text-slate-500 dark:text-slate-400">
          {active.length} in use{archived.length ? ` · ${archived.length} kept for reprints` : ''}
        </span>
        <Button variant="outline" size="sm" onClick={load} disabled={loading}>
          <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </Button>
      </div>

      {loadError ? (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
          {loadError}
        </div>
      ) : profiles === null ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[0, 1].map(i => (
            <div key={i} className="h-52 animate-pulse rounded-2xl border border-slate-200/70 bg-slate-100/70 dark:border-slate-800 dark:bg-slate-800/40" />
          ))}
        </div>
      ) : list.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center gap-2 py-14 text-center">
            <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 flex items-center justify-center">
              <Palette className="w-6 h-6 text-indigo-500" />
            </div>
            <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">No branding yet</div>
            <div className="max-w-sm text-xs text-slate-500 dark:text-slate-400">
              Add your firm letterhead once, and it prints on every invoice and quotation.
            </div>
            <Button size="sm" className="mt-2" onClick={() => setEditing({ create: true })}>
              <Plus className="w-4 h-4 mr-1.5" /> New branding
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {list.map((p, i) => {
            const isDefault = p.id === defaultId || (p.isDefault && !p.archived);
            const usage = p.usage || { invoices: 0, quotations: 0 };
            return (
              <div
                key={p.id}
                className={`animate-fade-up relative overflow-hidden rounded-2xl border bg-white p-4 shadow-sm transition-all duration-300 dark:bg-slate-900 ${
                  p.archived
                    ? 'border-slate-200/60 opacity-80 dark:border-slate-800'
                    : isDefault
                      ? 'border-indigo-300 ring-1 ring-indigo-200 dark:border-indigo-800 dark:ring-indigo-900'
                      : 'border-slate-200/80 dark:border-slate-800'
                }`}
                style={{ animationDelay: `${Math.min(i, 8) * 45}ms` }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800">
                      {p.logoBase64
                        ? <img src={p.logoBase64} alt="" className="max-h-full max-w-full object-contain" />
                        : <Palette className="w-5 h-5 text-slate-400" />}
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100" title={p.name}>{p.name || 'Untitled branding'}</div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        {isDefault && (
                          <span className="flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                            <CheckCheck className="w-3 h-3" /> Default
                          </span>
                        )}
                        {p.archived && (
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                            Kept for reprints
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center">
                    <Button
                      variant="ghost" size="icon"
                      className="h-8 w-8 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                      title="Edit branding"
                      onClick={() => setEditing(p)}
                    >
                      <Edit className="w-4 h-4" />
                    </Button>
                    <Button
                      variant="ghost" size="icon"
                      className="h-8 w-8 text-red-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                      title={active.length <= 1 ? 'Keep at least one branding' : 'Remove branding'}
                      disabled={active.length <= 1 && !p.archived}
                      onClick={() => setDeleteTarget(p)}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>

                <div className="mt-3 space-y-0.5 text-xs text-slate-600 dark:text-slate-300">
                  <div className="font-medium text-slate-800 dark:text-slate-200">{p.firmName || 'No firm name'}</div>
                  {p.firmGstin && <div>GSTIN {p.firmGstin}</div>}
                  {p.firmContact && <div className="truncate">{p.firmContact}</div>}
                  {(p.bankName || p.upiId) && (
                    <div className="truncate text-slate-500 dark:text-slate-400">
                      {[p.bankName, p.upiId ? `UPI ${p.upiId}` : ''].filter(Boolean).join(' · ')}
                    </div>
                  )}
                </div>

                <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <span className="text-[11px] text-slate-400 dark:text-slate-500">
                    {usage.invoices} invoice{usage.invoices === 1 ? '' : 's'} · {usage.quotations} quotation{usage.quotations === 1 ? '' : 's'}
                  </span>
                  {!p.archived && !isDefault ? (
                    <Button
                      size="sm" variant="outline" className="h-7 text-xs"
                      disabled={busyId === p.id}
                      onClick={() => makeDefault(p)}
                    >
                      {busyId === p.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Make default'}
                    </Button>
                  ) : isDefault && !p.archived ? (
                    <span className="flex items-center gap-1 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                      <CheckCheck className="w-3.5 h-3.5" /> Used for new documents
                    </span>
                  ) : (
                    <span className="text-[11px] text-slate-400">Archived</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {editing && (
        <BrandingFormDialog
          initial={editing.create ? null : editing}
          template={editing.create ? defaultBrandingProfile(list) : null}
          onClose={() => setEditing(null)}
          onSaved={async () => { setEditing(null); await load(); }}
        />
      )}
      {deleteTarget && (
        <DeleteBrandingDialog
          profile={deleteTarget}
          onClose={() => setDeleteTarget(null)}
          onDone={async () => { setDeleteTarget(null); await load(); }}
        />
      )}
    </div>
  );
}

function BrandingFormDialog({ initial, template, onClose, onSaved }) {
  const { call } = useApi();
  const [f, setF] = useState(() => ({
    ...brandingTemplateFrom(initial ? null : template),
    ...(initial || {}),
    isDefault: initial ? !!initial.isDefault : false,
  }));
  const [saving, setSaving] = useState(false);

  function onLogoChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 500 * 1024) { toast.error('Logo must be under 500KB. Compress it and try again.'); return; }
    const reader = new FileReader();
    reader.onload = () => setF(prev => ({ ...prev, logoBase64: reader.result }));
    reader.readAsDataURL(file);
  }

  async function save(e) {
    e.preventDefault();
    if (!String(f.name || '').trim()) { toast.error('Give this branding a name'); return; }
    setSaving(true);
    try {
      const body = {
        name: f.name, firmName: f.firmName, firmAddress: f.firmAddress, firmGstin: f.firmGstin,
        firmContact: f.firmContact, firmEmail: f.firmEmail, firmPhone: f.firmPhone,
        bankName: f.bankName, bankAccount: f.bankAccount, bankIfsc: f.bankIfsc, upiId: f.upiId,
        logoBase64: f.logoBase64 || '', primaryColor: f.primaryColor, footerText: f.footerText,
        isDefault: !!f.isDefault,
      };
      if (initial && initial.id) {
        await call(`brandings/${initial.id}`, { method: 'PUT', body });
        toast.success('Branding saved');
      } else {
        await call('brandings', { method: 'POST', body });
        toast.success('Branding added');
      }
      await onSaved();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open onOpenChange={(o) => { if (!o && !saving) onClose(); }}>
      <DialogContent className="max-w-3xl w-[95vw] max-h-[90vh] overflow-y-auto p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle>{initial && initial.id ? `Edit "${initial.name}"` : 'New branding'}</DialogTitle>
          <DialogDescription>
            This is what prints at the top of invoices and quotations, plus the payment details and footer.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={save} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <Field label="Branding name *"><Input value={f.name || ''} onChange={e => setF({ ...f, name: e.target.value })} placeholder="JMC & Co" required /></Field>
                <Field label="Firm name on the PDF"><Input value={f.firmName || ''} onChange={e => setF({ ...f, firmName: e.target.value })} /></Field>
                <Field label="GSTIN"><Input value={f.firmGstin || ''} onChange={e => setF({ ...f, firmGstin: e.target.value })} /></Field>
                <Field label="Email"><Input value={f.firmEmail || ''} onChange={e => setF({ ...f, firmEmail: e.target.value })} /></Field>
                <Field label="Phone"><Input value={f.firmPhone || ''} onChange={e => setF({ ...f, firmPhone: e.target.value })} /></Field>
                <Field label="PDF accent colour">
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={/^#[0-9a-fA-F]{6}$/.test(f.primaryColor || '') ? f.primaryColor : '#0f172a'}
                      onChange={e => setF({ ...f, primaryColor: e.target.value })}
                      className="h-9 w-12 cursor-pointer rounded border border-slate-200 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-900"
                      aria-label="PDF accent colour"
                    />
                    <Input value={f.primaryColor || ''} onChange={e => setF({ ...f, primaryColor: e.target.value })} placeholder="#0f172a" />
                  </div>
                </Field>
                <Field label="Address" className="col-span-2"><Textarea rows={2} value={f.firmAddress || ''} onChange={e => setF({ ...f, firmAddress: e.target.value })} /></Field>
                <Field label="Contact line on the PDF" className="col-span-2"><Input value={f.firmContact || ''} onChange={e => setF({ ...f, firmContact: e.target.value })} /></Field>
              </div>
              <Separator />
              <div className="font-semibold text-sm">Bank / UPI (prints on invoices)</div>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Bank name"><Input value={f.bankName || ''} onChange={e => setF({ ...f, bankName: e.target.value })} /></Field>
                <Field label="Account number"><Input value={f.bankAccount || ''} onChange={e => setF({ ...f, bankAccount: e.target.value })} /></Field>
                <Field label="IFSC"><Input value={f.bankIfsc || ''} onChange={e => setF({ ...f, bankIfsc: e.target.value })} /></Field>
                <Field label="UPI ID"><Input value={f.upiId || ''} onChange={e => setF({ ...f, upiId: e.target.value })} /></Field>
              </div>
              <Field label="PDF footer text"><Input value={f.footerText || ''} onChange={e => setF({ ...f, footerText: e.target.value })} /></Field>
            </div>
            <div className="space-y-3">
              <div className="font-semibold text-sm">Logo</div>
              <div className="flex aspect-square items-center justify-center rounded-lg border-2 border-dashed bg-slate-50 dark:border-slate-700 dark:bg-slate-800/40">
                {f.logoBase64
                  ? <img src={f.logoBase64} alt="logo" className="max-h-full max-w-full p-3" />
                  : <span className="text-xs text-slate-400">No logo uploaded</span>}
              </div>
              <label className="block">
                <span className="sr-only">Upload logo</span>
                <input type="file" accept="image/png,image/jpeg" onChange={onLogoChange} className="block w-full text-xs text-slate-500 file:mr-3 file:rounded-md file:border-0 file:bg-indigo-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-indigo-700 hover:file:bg-indigo-100" />
              </label>
              <p className="text-[11px] text-slate-500">PNG or JPG, square, under 500KB.</p>
              {f.logoBase64 && (
                <Button type="button" variant="outline" size="sm" onClick={() => setF({ ...f, logoBase64: '' })}>Remove logo</Button>
              )}
              <Separator />
              <div className="flex items-start gap-2">
                <Switch
                  id="branding-default"
                  checked={!!f.isDefault}
                  onCheckedChange={v => setF({ ...f, isDefault: v })}
                  disabled={initial ? !!initial.isDefault : false}
                />
                <div>
                  <Label htmlFor="branding-default" className="text-xs">Default for new invoices and quotations</Label>
                  {initial && initial.isDefault && (
                    <p className="text-[11px] text-slate-500">This is the default. Make another branding the default to change it.</p>
                  )}
                </div>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
            <Button type="submit" disabled={saving}>
              {saving ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Saving</> : (initial && initial.id ? 'Save changes' : 'Add branding')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DeleteBrandingDialog({ profile, onClose, onDone }) {
  const { call } = useApi();
  const [preview, setPreview] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await call(`brandings/${profile.id}/deletion-preview`);
        if (!cancelled) setPreview(data.preview);
      } catch (e) {
        if (!cancelled) setLoadError(e.message || 'Could not work out what this would affect');
      }
    })();
    return () => { cancelled = true; };
  }, [profile.id]);

  const name = String(profile.name || '').trim();
  const matches = typed.trim() === name;

  async function confirm() {
    if (!matches || busy || !preview || preview.blocked) return;
    setBusy(true);
    try {
      const res = await call(`brandings/${profile.id}`, { method: 'DELETE' });
      toast.success(res.outcome === 'archived'
        ? `"${name}" is kept for reprints and no longer offered on new documents`
        : `"${name}" removed`);
      await onDone();
    } catch (e) {
      toast.error(e.message || 'Could not remove the branding');
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={(o) => { if (!o && !busy) onClose(); }}>
      <DialogContent className="max-w-lg w-[95vw] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-red-50 dark:bg-red-950/40 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400" />
            </div>
            <div>
              <DialogTitle className="text-base">Remove "{name}"?</DialogTitle>
              <DialogDescription className="text-xs">Only this organisation's branding changes.</DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {loadError ? (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
            {loadError}
          </div>
        ) : !preview ? (
          <div className="flex items-center gap-2 py-6 text-sm text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin" /> Checking what uses this branding...
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-800/50">
                <Receipt className="w-3.5 h-3.5 text-slate-400" />
                <div className="mt-1 text-lg font-bold text-slate-900 dark:text-slate-100">{preview.usage.invoices}</div>
                <div className="text-[10px] uppercase tracking-wide text-slate-500">Invoices</div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-800/50">
                <FileText className="w-3.5 h-3.5 text-slate-400" />
                <div className="mt-1 text-lg font-bold text-slate-900 dark:text-slate-100">{preview.usage.quotations}</div>
                <div className="text-[10px] uppercase tracking-wide text-slate-500">Quotations</div>
              </div>
            </div>

            {preview.blocked ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
                {preview.blocked}
              </div>
            ) : preview.action === 'archive' ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300">
                <span className="font-semibold text-slate-800 dark:text-slate-100">Kept for reprints.</span>{' '}
                {preview.inUse
                  ? `${preview.usage.invoices + preview.usage.quotations} document${preview.usage.invoices + preview.usage.quotations === 1 ? '' : 's'} were issued with this branding. They keep printing with it, but it will no longer be offered on new ones.`
                  : 'This branding is not used by any document yet, but it is the letterhead currently on record for this organisation, so it is kept rather than deleted.'}
              </div>
            ) : (
              <div className="rounded-xl border border-red-200/70 bg-red-50/60 p-3 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/20 dark:text-red-300">
                <span className="font-semibold">Deleted outright.</span> No invoice or quotation uses this branding, so nothing else changes.
              </div>
            )}

            {preview.isDefault && preview.newDefaultName && (
              <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-800/50 dark:text-slate-300">
                "{preview.newDefaultName}" becomes the default for new documents.
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="confirm-branding-name" className="text-xs text-slate-600 dark:text-slate-300">
                Type <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">{name}</span> to confirm
              </Label>
              <Input
                id="confirm-branding-name"
                autoFocus
                autoComplete="off"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                placeholder={name}
                className={typed && !matches ? 'border-red-300 focus-visible:ring-red-400' : ''}
              />
            </div>
          </div>
        )}

        <DialogFooter className="gap-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button
            type="button"
            onClick={confirm}
            disabled={!matches || busy || !preview || !!preview.blocked}
            className="bg-red-600 hover:bg-red-500 text-white"
          >
            {busy ? <><Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> Removing</> : (preview && preview.action === 'archive' ? 'Remove from picker' : 'Delete branding')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// =================== RECEIVABLES (AGING) ===================
function ReceivablesView({ user, setView }) {
  const { call } = useApi();
  const [data, setData] = useState(null);
  const [sortField, setSortField] = useState('total');
  const [sortOrder, setSortOrder] = useState('desc');
  const [ledgerClientId, setLedgerClientId] = useState(null);
  const [invoiceClientId, setInvoiceClientId] = useState(null);
  const [adjClient, setAdjClient] = useState(null);
  const [brandings, setBrandings] = useState([]);

  useEffect(() => {
    call('brandings').then(b => setBrandings(b.brandings || [])).catch(() => {});
  }, []);

  function handleSort(field) {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  }

  const sortedClients = useMemo(() => {
    if (!data || !data.perClient) return [];
    return [...data.perClient].sort((a, b) => {
      let valA = a[sortField];
      let valB = b[sortField];
      if (valA === undefined || valA === null) valA = '';
      if (valB === undefined || valB === null) valB = '';
      if (typeof valA === 'string') {
        return sortOrder === 'asc'
          ? valA.localeCompare(valB)
          : valB.localeCompare(valA);
      } else {
        return sortOrder === 'asc'
          ? (valA > valB ? 1 : -1)
          : (valB > valA ? 1 : -1);
      }
    });
  }, [data, sortField, sortOrder]);

  async function load() {
    try { setData(await call('reports/aging')); }
    catch (e) { toast.error(e.message); }
  }
  useEffect(() => { load(); }, []);

  if (!data) return <div className="text-slate-500">Loading report...</div>;

  const t = data.totals;
  const buckets = [
    { key: 'current', label: 'Current (Not Due)', color: '#10b981', fill: 'bg-emerald-500', text: 'text-emerald-700' },
    { key: 'b30', label: '1-30 Days', color: '#f59e0b', fill: 'bg-amber-500', text: 'text-amber-700' },
    { key: 'b60', label: '31-60 Days', color: '#f97316', fill: 'bg-orange-500', text: 'text-orange-700' },
    { key: 'b90', label: '61-90 Days', color: '#ef4444', fill: 'bg-red-500', text: 'text-red-700' },
    { key: 'b90plus', label: '90+ Days', color: '#991b1b', fill: 'bg-red-900', text: 'text-red-900' },
  ];

  // Stacked horizontal bar per client (top 10)
  const top = data.perClient.slice(0, 10);

  function doExport() {
    const rows = data.perClient.map(r => ({
      Client: r.clientName,
      Company: r.companyName,
      'Opening Balance': r.openingBalance,
      'As On': r.openingAsOn,
      'Current': r.current,
      '1-30 Days': r.b30,
      '31-60 Days': r.b60,
      '61-90 Days': r.b90,
      '90+ Days': r.b90plus,
      'Total Due': r.total,
      'Unpaid Invoices': r.unpaidInvoiceCount,
      'Oldest Due': r.oldestInvoiceDate,
    }));
    exportToExcel(rows, `aging_report_${data.asOn}.xlsx`);
    toast.success(`Exported ${rows.length} clients`);
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Receivables — Aging Report"
        subtitle={`As on ${data.asOn} • Total outstanding: ₹${t.total.toLocaleString('en-IN')}`}
        action={<Button variant="outline" onClick={doExport}><FileSpreadsheet className="w-4 h-4 mr-2" />Export</Button>}
      />

      {/* Bucket summary cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        {buckets.map(b => {
          const val = t[b.key] || 0;
          const pct = t.total > 0 ? (val / t.total * 100) : 0;
          return (
            <Card key={b.key} className="overflow-hidden">
              <div className={`h-1 ${b.fill}`} />
              <CardContent className="p-4">
                <div className="text-xs text-slate-500 mb-1">{b.label}</div>
                <div className={`text-2xl font-bold ${b.text}`}>₹{val.toLocaleString('en-IN')}</div>
                <div className="text-xs text-slate-500 mt-1">{pct.toFixed(1)}% of total</div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {data.perClient.length === 0 ? (
        <Card>
          <CardContent className="p-12 text-center text-slate-500">
            🎉 No outstanding receivables. All clients are paid up!
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Aging chart */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Aging Distribution</CardTitle>
                <CardDescription>Total receivables by bucket</CardDescription>
              </CardHeader>
              <CardContent>
                <AgingPieChart totals={t} buckets={buckets} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Top 10 Clients by Outstanding</CardTitle>
                <CardDescription>Stacked by aging bucket</CardDescription>
              </CardHeader>
              <CardContent>
                <AgingBarChart clients={top} buckets={buckets} />
              </CardContent>
            </Card>
          </div>

          {/* Per-client table */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Client-wise Aging Detail</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <SortableHeader label="Client" field="clientName" currentField={sortField} currentOrder={sortOrder} onSort={handleSort} />
                    <SortableHeader label="Current" field="current" currentField={sortField} currentOrder={sortOrder} onSort={handleSort} className="text-right" />
                    <SortableHeader label="1-30 d" field="b30" currentField={sortField} currentOrder={sortOrder} onSort={handleSort} className="text-right" />
                    <SortableHeader label="31-60 d" field="b60" currentField={sortField} currentOrder={sortOrder} onSort={handleSort} className="text-right" />
                    <SortableHeader label="61-90 d" field="b90" currentField={sortField} currentOrder={sortOrder} onSort={handleSort} className="text-right" />
                    <SortableHeader label="90+ d" field="b90plus" currentField={sortField} currentOrder={sortOrder} onSort={handleSort} className="text-right" />
                    <SortableHeader label="Total Due" field="total" currentField={sortField} currentOrder={sortOrder} onSort={handleSort} className="text-right font-bold" />
                    <SortableHeader label="Oldest" field="oldestInvoiceDate" currentField={sortField} currentOrder={sortOrder} onSort={handleSort} />
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sortedClients.map(r => (
                    <TableRow key={r.clientId} className="hover:bg-slate-50 cursor-pointer" onClick={() => r.clientId && !r.clientId.startsWith('_orphan_') && setLedgerClientId(r.clientId)}>
                      <TableCell>
                        <div className="font-medium text-indigo-600 hover:underline">{r.clientName}</div>
                        {r.companyName && <div className="text-xs text-slate-500">{r.companyName}</div>}
                        {r.openingBalance > 0 && (
                          <div className="text-[10px] text-amber-700 mt-0.5">
                            Incl. opening ₹{r.openingBalance.toLocaleString('en-IN')} (as on {r.openingAsOn})
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-right text-sm">{r.current > 0 ? `₹${r.current.toLocaleString('en-IN')}` : '-'}</TableCell>
                      <TableCell className="text-right text-sm text-amber-700">{r.b30 > 0 ? `₹${r.b30.toLocaleString('en-IN')}` : '-'}</TableCell>
                      <TableCell className="text-right text-sm text-orange-700">{r.b60 > 0 ? `₹${r.b60.toLocaleString('en-IN')}` : '-'}</TableCell>
                      <TableCell className="text-right text-sm text-red-700">{r.b90 > 0 ? `₹${r.b90.toLocaleString('en-IN')}` : '-'}</TableCell>
                      <TableCell className="text-right text-sm text-red-900 font-semibold">{r.b90plus > 0 ? `₹${r.b90plus.toLocaleString('en-IN')}` : '-'}</TableCell>
                      <TableCell className="text-right font-bold">₹{r.total.toLocaleString('en-IN')}</TableCell>
                      <TableCell className="text-xs text-slate-500">{r.oldestInvoiceDate || '-'}</TableCell>
                      <TableCell className="text-right" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1">
                          {r.clientId && !r.clientId.startsWith('_orphan_') && (
                            <>
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 text-xs px-2 gap-1 border-indigo-200 text-indigo-700 hover:bg-indigo-50"
                                onClick={() => setInvoiceClientId(r.clientId)}
                                title="Generate Invoice for client"
                              >
                                <FilePlus className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">Invoice</span>
                              </Button>

                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 text-xs px-2 gap-1 border-amber-200 text-amber-800 hover:bg-amber-50"
                                onClick={() => setAdjClient({ id: r.clientId, name: r.clientName, company: r.companyName })}
                                title="Direct Debit or Credit Ledger Entry"
                              >
                                <PlusCircle className="w-3.5 h-3.5 text-amber-600" />
                                <span className="hidden sm:inline">Debit/Credit</span>
                              </Button>

                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 w-7 p-0"
                                onClick={() => setLedgerClientId(r.clientId)}
                                title="View Client Ledger"
                              >
                                <Receipt className="w-4 h-4 text-slate-600" />
                              </Button>
                            </>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                  <TableRow className="bg-slate-100 font-bold">
                    <TableCell>TOTAL</TableCell>
                    <TableCell className="text-right">₹{t.current.toLocaleString('en-IN')}</TableCell>
                    <TableCell className="text-right text-amber-700">₹{t.b30.toLocaleString('en-IN')}</TableCell>
                    <TableCell className="text-right text-orange-700">₹{t.b60.toLocaleString('en-IN')}</TableCell>
                    <TableCell className="text-right text-red-700">₹{t.b90.toLocaleString('en-IN')}</TableCell>
                    <TableCell className="text-right text-red-900">₹{t.b90plus.toLocaleString('en-IN')}</TableCell>
                    <TableCell className="text-right text-lg">₹{t.total.toLocaleString('en-IN')}</TableCell>
                    <TableCell />
                    <TableCell />
                  </TableRow>
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      )}

      {ledgerClientId && (
        <ClientLedger
          clientId={ledgerClientId}
          onClose={() => { setLedgerClientId(null); load(); }}
          user={user}
        />
      )}
      {invoiceClientId && (
        <InvoiceForm
          initialClientId={invoiceClientId}
          brandings={brandings}
          onClose={() => setInvoiceClientId(null)}
          onSaved={(inv) => { setInvoiceClientId(null); load(); generateInvoicePDF(inv, resolveDocBranding(inv, brandings)); }}
        />
      )}
      {adjClient && (
        <LedgerAdjustmentForm
          clientId={adjClient.id}
          client={adjClient}
          onClose={() => setAdjClient(null)}
          onSaved={() => { setAdjClient(null); load(); }}
        />
      )}
    </div>
  );
}

function AgingPieChart({ totals, buckets }) {
  // Lazy load recharts
  const [Recharts, setRecharts] = useState(null);
  useEffect(() => { import('recharts').then(m => setRecharts(m)); }, []);
  if (!Recharts) return <div className="h-72 flex items-center justify-center text-slate-400">Loading chart...</div>;
  const { ResponsiveContainer, PieChart, Pie, Cell, Tooltip, Legend } = Recharts;
  const data = buckets.map(b => ({ name: b.label, value: totals[b.key] || 0, color: b.color })).filter(d => d.value > 0);
  return (
    <ResponsiveContainer width="100%" height={300}>
      <PieChart>
        <Pie data={data} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={90} innerRadius={50} paddingAngle={2}>
          {data.map((d, i) => <Cell key={i} fill={d.color} />)}
        </Pie>
        <Tooltip formatter={(v) => `₹${v.toLocaleString('en-IN')}`} />
        <Legend wrapperStyle={{ fontSize: '12px' }} />
      </PieChart>
    </ResponsiveContainer>
  );
}

function AgingBarChart({ clients, buckets }) {
  const [Recharts, setRecharts] = useState(null);
  useEffect(() => { import('recharts').then(m => setRecharts(m)); }, []);
  if (!Recharts) return <div className="h-72 flex items-center justify-center text-slate-400">Loading chart...</div>;
  const { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Legend, CartesianGrid } = Recharts;
  const data = clients.map(c => ({
    name: c.clientName.length > 14 ? c.clientName.slice(0, 13) + '...' : c.clientName,
    'Current': c.current, '1-30d': c.b30, '31-60d': c.b60, '61-90d': c.b90, '90+d': c.b90plus,
  }));
  return (
    <ResponsiveContainer width="100%" height={300}>
      <BarChart data={data} layout="vertical" margin={{ left: 10, right: 10 }}>
        <CartesianGrid strokeDasharray="3 3" horizontal={false} />
        <XAxis type="number" tick={{ fontSize: 11 }} tickFormatter={v => `₹${(v / 1000).toFixed(0)}k`} />
        <YAxis dataKey="name" type="category" tick={{ fontSize: 11 }} width={90} />
        <Tooltip formatter={(v) => `₹${v.toLocaleString('en-IN')}`} />
        <Legend wrapperStyle={{ fontSize: '11px' }} />
        <Bar dataKey="Current" stackId="a" fill={buckets[0].color} />
        <Bar dataKey="1-30d" stackId="a" fill={buckets[1].color} />
        <Bar dataKey="31-60d" stackId="a" fill={buckets[2].color} />
        <Bar dataKey="61-90d" stackId="a" fill={buckets[3].color} />
        <Bar dataKey="90+d" stackId="a" fill={buckets[4].color} />
      </BarChart>
    </ResponsiveContainer>
  );
}

// =================== COMPLIANCES ===================
const ALL_PERMS = [
  { key: 'dashboard', label: 'Dashboard' },
  { key: 'calendar', label: 'Calendar' },
  { key: 'appointments', label: 'Appointments' },
  { key: 'leads', label: 'Leads' },
  { key: 'tasks', label: 'Tasks' },
  { key: 'department', label: 'Department' },
  { key: 'clients', label: 'Clients' },
  { key: 'invoices', label: 'Invoices' },
  { key: 'receivables', label: 'Receivables' },
  { key: 'quotations', label: 'Quotations' },
  { key: 'compliances', label: 'Compliances' },
];

function PermissionsDialog({ target, onClose }) {
  const { call } = useApi();
  const [perms, setPerms] = useState({ ...(target.permissions || {}) });
  const [saving, setSaving] = useState(false);
  async function save() {
    setSaving(true);
    try {
      await call(`users/${target.id}/permissions`, { method: 'PUT', body: { permissions: perms } });
      toast.success('Permissions updated. User must log out and back in for changes to apply.');
      onClose();
    } catch (e) { toast.error(e.message); } finally { setSaving(false); }
  }
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-md w-[95vw] max-h-[90vh] overflow-y-auto p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle>Module Access — {target.name}</DialogTitle>
          <DialogDescription>
            Toggle module visibility for this user. Admins always have access to everything.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          {ALL_PERMS.map(p => {
            const enabled = perms[p.key] !== false;
            return (
              <label key={p.key} className="flex items-center justify-between border rounded-md p-3 cursor-pointer hover:bg-slate-50">
                <span className="text-sm font-medium">{p.label}</span>
                <Switch checked={enabled} onCheckedChange={v => setPerms({ ...perms, [p.key]: v })} />
              </label>
            );
          })}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={save} disabled={saving}>{saving ? 'Saving...' : 'Save Permissions'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function OrgAccessDialog({ target, onClose }) {
  const { call } = useApi();
  const [organisations, setOrganisations] = useState([]);
  const [allowedOrgIds, setAllowedOrgIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  async function loadData() {
    try {
      const orgData = await call('organisations?all=true');
      if (orgData.organisations) {
        setOrganisations(orgData.organisations);
      }
      const userOrgs = target.orgs || [];
      setAllowedOrgIds(userOrgs.map(o => o.orgId));
    } catch (e) {
      toast.error(e.message || 'Failed to load organization data');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleSave() {
    setSaving(true);
    try {
      await call(`users/${target.id}`, {
        method: 'PUT',
        body: { allowedOrgIds }
      });
      toast.success('Organization access updated successfully');
      onClose();
    } catch (e) {
      toast.error(e.message || 'Failed to update access');
    } finally {
      setSaving(false);
    }
  }

  function toggleOrg(orgId) {
    if (allowedOrgIds.includes(orgId)) {
      setAllowedOrgIds(allowedOrgIds.filter(id => id !== orgId));
    } else {
      setAllowedOrgIds([...allowedOrgIds, orgId]);
    }
  }

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-md w-[95vw] max-h-[90vh] overflow-y-auto p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle>Organization Access — {target.name}</DialogTitle>
          <DialogDescription>
            Enable or disable this user&apos;s access to different organizations in the system.
          </DialogDescription>
        </DialogHeader>
        {loading ? (
          <div className="py-8 text-center text-slate-500 text-sm">Loading organizations...</div>
        ) : (
          <div className="space-y-3 py-2">
            {organisations.length === 0 ? (
              <div className="text-center text-slate-500 py-4 text-xs">No organizations found.</div>
            ) : (
              organisations.map(org => {
                const isEnabled = allowedOrgIds.includes(org.id);
                return (
                  <label key={org.id} className="flex items-center justify-between border rounded-md p-3 cursor-pointer hover:bg-slate-50 transition-colors">
                    <div className="flex flex-col">
                      <span className="text-sm font-semibold text-slate-700">{org.name}</span>
                      <span className="text-[10px] text-slate-400">ID: {org.id}</span>
                    </div>
                    <Switch checked={isEnabled} onCheckedChange={() => toggleOrg(org.id)} />
                  </label>
                );
              })
            )}
          </div>
        )}
        <DialogFooter className="pt-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave} disabled={loading || saving}>
            {saving ? 'Saving...' : 'Save Access'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function CompliancesView({ user }) {
  const { call } = useApi();
  const [compliances, setCompliances] = useState([]);
  const [clients, setClients] = useState([]);
  const [allOrgClients, setAllOrgClients] = useState([]);
  const [usersList, setUsersList] = useState([]);
  const [stats, setStats] = useState({ totalClients: 0, totalCompliances: 0, reviewDueCount: 0, reviewedCount: 0 });
  const [todayStr, setTodayStr] = useState(new Date().toISOString().slice(0, 10));
  const [loading, setLoading] = useState(true);
  const [syncingTasks, setSyncingTasks] = useState(false);
  const [exporting, setExporting] = useState(false);

  // Filters & search
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCompliance, setFilterCompliance] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all'); // all | due | soon | uptodate | unscheduled
  const [filterAssignee, setFilterAssignee] = useState('all'); // all | unassigned | <userId>

  // Modals
  const [columnModalOpen, setColumnModalOpen] = useState(false);
  const [editingCompliance, setEditingCompliance] = useState(null);
  const [addClientModalOpen, setAddClientModalOpen] = useState(false);
  const [manageCompliancesModalOpen, setManageCompliancesModalOpen] = useState(false);

  // Row in-progress updating trackers
  const [updatingClientIds, setUpdatingClientIds] = useState(new Set());

  const canManageCompliances = user && (user.role === 'admin' || user.role === 'manager' || user.permissions?.compliances);

  // Helper to calculate next review date in UI
  function computeNextReviewDate(lastReviewedOn, periodMonths, createdAt) {
    const months = Number(periodMonths);
    if (!months || months <= 0) return null;
    if (lastReviewedOn) {
      const d = new Date(lastReviewedOn);
      if (!isNaN(d.getTime())) {
        d.setMonth(d.getMonth() + months);
        return d.toISOString().slice(0, 10);
      }
    }
    if (createdAt) return createdAt.slice(0, 10);
    return todayStr;
  }

  // Load all compliances, clients, and users data
  async function loadData() {
    setLoading(true);
    try {
      const res = await call('compliances');
      setCompliances(res.compliances || []);
      setClients(res.clients || []);
      setAllOrgClients(res.allOrgClients || []);
      setUsersList(res.users || []);
      if (res.stats) setStats(res.stats);
      if (res.today) setTodayStr(res.today);
    } catch (e) {
      toast.error('Failed to load compliances: ' + e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  // Update a single client compliance setting (applicability, assignee, last reviewed, period)
  async function updateClientSetting(clientId, updates, autoCreateTask = true) {
    // Optimistic UI update
    setClients(prev => prev.map(cl => {
      if (cl.id !== clientId) return cl;
      const merged = { ...cl, ...updates };
      const currentPeriod = merged.autoReviewPeriodMonths || 3;
      const nextDate = computeNextReviewDate(merged.lastReviewedOn, currentPeriod, merged.createdAt);
      merged.nextReviewDate = nextDate;
      merged.isReviewDue = nextDate ? nextDate <= todayStr : false;
      return merged;
    }));

    setUpdatingClientIds(prev => new Set(prev).add(clientId));
    try {
      const res = await call('compliances/client-matrix', {
        method: 'PUT',
        body: { clientId, ...updates, autoCreateTask },
      });
      if (res.taskCreated) {
        toast.success(`⚡ Due review task automatically created for ${res.client?.name || 'client'}!`);
      }
    } catch (e) {
      toast.error('Failed to update client: ' + e.message);
      // Revert from server
      loadData();
    } finally {
      setUpdatingClientIds(prev => {
        const next = new Set(prev);
        next.delete(clientId);
        return next;
      });
    }
  }

  // Toggle compliance applicability checkbox for a client
  function toggleApplicability(client, complianceId) {
    const currentList = Array.isArray(client.applicableCompliances) ? client.applicableCompliances : [];
    const hasIt = currentList.includes(complianceId);
    const updated = hasIt
      ? currentList.filter(id => id !== complianceId)
      : [...currentList, complianceId];
    updateClientSetting(client.id, {
      applicableCompliances: updated,
      complianceEnabled: updated.length > 0 ? true : (client.complianceEnabled ?? true),
    }, false);
  }

  // Remove client from compliance matrix (disable compliance tracking)
  async function removeClientFromCompliance(client) {
    if (!confirm(`Remove "${client.name}" from Compliances tab?\n\nThis will disable compliance tracking and clear applicable compliances for this client. The client will still exist in PMS and can be re-enabled anytime.`)) return;

    try {
      await call('compliances/client-matrix', {
        method: 'PUT',
        body: {
          clientId: client.id,
          complianceEnabled: false,
          applicableCompliances: [],
        },
      });
      toast.success(`"${client.name}" removed from Compliances tab.`);
      setClients(prev => prev.filter(c => c.id !== client.id));
    } catch (e) {
      toast.error('Failed to remove client: ' + e.message);
    }
  }

  // Quick mark client as reviewed today
  async function markReviewedToday(client) {
    try {
      const res = await call('compliances/mark-reviewed', {
        method: 'POST',
        body: { clientId: client.id, reviewedDate: todayStr },
      });
      toast.success(`Marked ${client.name} as reviewed today! Next review scheduled for ${res.nextReviewDate}`);
      setClients(prev => prev.map(cl => {
        if (cl.id !== client.id) return cl;
        return {
          ...cl,
          lastReviewedOn: todayStr,
          nextReviewDate: res.nextReviewDate,
          isReviewDue: false,
          pendingReviewTask: null,
        };
      }));
    } catch (e) {
      toast.error('Failed to mark reviewed: ' + e.message);
    }
  }

  // Auto-sync/create review tasks for all overdue clients
  async function syncReviewTasks() {
    setSyncingTasks(true);
    try {
      const res = await call('compliances/sync-review-tasks', { method: 'POST' });
      if (res.createdCount > 0) {
        toast.success(`Created ${res.createdCount} automated review tasks for assigned staff!`);
      } else {
        toast.info('All clients with assigned staff are up to date. No pending review tasks needed.');
      }
      loadData();
    } catch (e) {
      toast.error('Failed to sync review tasks: ' + e.message);
    } finally {
      setSyncingTasks(false);
    }
  }

  // Delete compliance column
  async function deleteCompliance(comp) {
    const isStd = comp.isStandard;
    const msg = isStd
      ? `Remove standard compliance "${comp.name}"?\n\nIt will be removed as a column in the matrix and unchecked from all clients. You can restore it anytime from "Manage Compliances".`
      : `Delete compliance column "${comp.name}"?\n\nIt will be removed as a column and unchecked from all clients.`;
    if (!confirm(msg)) return;
    try {
      await call(`compliances/${comp.id}`, { method: 'DELETE' });
      toast.success(`Compliance column "${comp.name}" removed.`);
      loadData();
    } catch (e) {
      toast.error('Failed to delete compliance: ' + e.message);
    }
  }

  // Helper to resolve user name
  function getUserName(userId) {
    if (!userId) return 'Unassigned';
    const u = usersList.find(x => x.id === userId);
    return u ? u.name : 'Unknown User';
  }

  // Filter clients for display
  const filteredClients = useMemo(() => {
    return clients.filter(cl => {
      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = (cl.name || '').toLowerCase().includes(q);
        const matchesCompany = (cl.company || '').toLowerCase().includes(q);
        const matchesGstin = (cl.gstin || '').toLowerCase().includes(q);
        const matchesPan = (cl.pan || '').toLowerCase().includes(q);
        const matchesPhone = (cl.phone || '').toLowerCase().includes(q);
        if (!matchesName && !matchesCompany && !matchesGstin && !matchesPan && !matchesPhone) {
          return false;
        }
      }

      // Filter by compliance applicability
      if (filterCompliance !== 'all') {
        const appList = Array.isArray(cl.applicableCompliances) ? cl.applicableCompliances : [];
        if (!appList.includes(filterCompliance)) return false;
      }

      // Filter by review status
      if (filterStatus === 'due') {
        if (!cl.isReviewDue) return false;
      } else if (filterStatus === 'soon') {
        if (cl.isReviewDue || !cl.nextReviewDate) return false;
        const diffDays = Math.ceil((new Date(cl.nextReviewDate) - new Date(todayStr)) / (1000 * 60 * 60 * 24));
        if (diffDays > 7 || diffDays < 0) return false;
      } else if (filterStatus === 'uptodate') {
        if (cl.isReviewDue || !cl.nextReviewDate) return false;
        const diffDays = Math.ceil((new Date(cl.nextReviewDate) - new Date(todayStr)) / (1000 * 60 * 60 * 24));
        if (diffDays <= 7) return false;
      } else if (filterStatus === 'unscheduled') {
        if (cl.lastReviewedOn) return false;
      }

      // Filter by assignee
      if (filterAssignee === 'unassigned') {
        if (cl.complianceAssignedTo || cl.assignedTo) return false;
      } else if (filterAssignee !== 'all') {
        if ((cl.complianceAssignedTo || cl.assignedTo) !== filterAssignee) return false;
      }

      return true;
    });
  }, [clients, searchQuery, filterCompliance, filterStatus, filterAssignee, todayStr]);

  // Status computation for badges
  function getClientReviewStatus(cl) {
    if (!cl.lastReviewedOn && !cl.nextReviewDate) {
      return { status: 'unscheduled', label: 'Not Scheduled', variant: 'outline', className: 'text-slate-500 border-slate-300' };
    }
    if (cl.isReviewDue) {
      const diffDays = cl.nextReviewDate
        ? Math.floor((new Date(todayStr) - new Date(cl.nextReviewDate)) / (1000 * 60 * 60 * 24))
        : 0;
      return {
        status: 'due',
        label: diffDays > 0 ? `Overdue by ${diffDays}d` : 'Review Due Today',
        variant: 'destructive',
        className: 'bg-red-50 text-red-700 border-red-300 animate-pulse font-semibold'
      };
    }
    if (cl.nextReviewDate) {
      const diffDays = Math.ceil((new Date(cl.nextReviewDate) - new Date(todayStr)) / (1000 * 60 * 60 * 24));
      if (diffDays <= 7) {
        return {
          status: 'soon',
          label: `Due in ${diffDays}d`,
          variant: 'outline',
          className: 'bg-amber-50 text-amber-700 border-amber-300 font-medium'
        };
      }
      return {
        status: 'uptodate',
        label: `Due in ${diffDays}d`,
        variant: 'outline',
        className: 'bg-emerald-50 text-emerald-700 border-emerald-300 font-medium'
      };
    }
    return { status: 'unknown', label: 'Up to Date', variant: 'outline', className: 'text-slate-500' };
  }

  // --- EXPORT TO EXCEL IN COMPLIANCE-WISE FORMAT ---
  async function exportComplianceWiseExcel() {
    setExporting(true);
    try {
      const XLSX = await import('xlsx');
      const wb = XLSX.utils.book_new();

      // Sheet 1: Master Compliance Matrix
      const matrixRows = clients.map((cl, idx) => {
        const statusInfo = getClientReviewStatus(cl);
        const row = {
          'S.No': idx + 1,
          'Client Name': cl.name,
          'Company / Business': cl.company || '-',
          'GSTIN': cl.gstin || '-',
          'PAN': cl.pan || '-',
          'Phone': cl.phone || '-',
          'Email': cl.email || '-',
          'Assigned Staff': getUserName(cl.complianceAssignedTo || cl.assignedTo),
          'Last Reviewed On': cl.lastReviewedOn || 'Never',
          'Review Interval (Months)': cl.autoReviewPeriodMonths || 3,
          'Next Review Due Date': cl.nextReviewDate || '-',
          'Review Status': statusInfo.label,
        };

        // Add each compliance column with YES/NO
        compliances.forEach(comp => {
          const isApp = Array.isArray(cl.applicableCompliances) && cl.applicableCompliances.includes(comp.id);
          row[comp.name] = isApp ? 'YES' : 'NO';
        });

        row['Total Applicable Compliances'] = (cl.applicableCompliances || []).length;
        return row;
      });

      const wsMatrix = XLSX.utils.json_to_sheet(matrixRows.length ? matrixRows : [{ Notice: 'No clients found' }]);
      XLSX.utils.book_append_sheet(wb, wsMatrix, 'Compliance Matrix');

      // Sheet 2: Compliance-Wise Master (Rows grouped compliance-wise)
      const compWiseRows = [];
      compliances.forEach(comp => {
        const appClients = clients.filter(cl => Array.isArray(cl.applicableCompliances) && cl.applicableCompliances.includes(comp.id));
        if (appClients.length === 0) {
          compWiseRows.push({
            'Compliance Name': comp.name,
            'Frequency': comp.frequency || 'Monthly',
            'Applicable Clients Count': 0,
            'Client Name': '-',
            'Company': '-',
            'GSTIN': '-',
            'Assigned Staff': '-',
            'Last Reviewed': '-',
            'Next Review Due': '-',
            'Review Status': 'No clients assigned',
          });
        } else {
          appClients.forEach(cl => {
            const statusInfo = getClientReviewStatus(cl);
            compWiseRows.push({
              'Compliance Name': comp.name,
              'Frequency': comp.frequency || 'Monthly',
              'Applicable Clients Count': appClients.length,
              'Client Name': cl.name,
              'Company': cl.company || '-',
              'GSTIN': cl.gstin || '-',
              'Contact Phone': cl.phone || '-',
              'Assigned Staff': getUserName(cl.complianceAssignedTo || cl.assignedTo),
              'Last Reviewed': cl.lastReviewedOn || 'Never',
              'Next Review Due': cl.nextReviewDate || '-',
              'Review Status': statusInfo.label,
            });
          });
        }
      });

      const wsCompWise = XLSX.utils.json_to_sheet(compWiseRows.length ? compWiseRows : [{ Notice: 'No compliance records' }]);
      XLSX.utils.book_append_sheet(wb, wsCompWise, 'Compliance Wise Master');

      // Sheets 3..N: Individual Sheet for EACH compliance
      compliances.forEach(comp => {
        const cleanSheetName = comp.name.replace(/[:\\/?*\[\]]/g, '').slice(0, 28);
        const appClients = clients.filter(cl => Array.isArray(cl.applicableCompliances) && cl.applicableCompliances.includes(comp.id));
        const rows = appClients.map((cl, idx) => {
          const statusInfo = getClientReviewStatus(cl);
          return {
            'S.No': idx + 1,
            'Client Name': cl.name,
            'Company': cl.company || '-',
            'GSTIN': cl.gstin || '-',
            'PAN': cl.pan || '-',
            'Phone': cl.phone || '-',
            'Email': cl.email || '-',
            'Assigned Staff': getUserName(cl.complianceAssignedTo || cl.assignedTo),
            'Last Reviewed On': cl.lastReviewedOn || 'Never',
            'Review Interval': `${cl.autoReviewPeriodMonths || 3} months`,
            'Next Review Due': cl.nextReviewDate || '-',
            'Review Status': statusInfo.label,
          };
        });

        const ws = XLSX.utils.json_to_sheet(rows.length ? rows : [{ Notice: `No clients marked applicable for ${comp.name}` }]);
        XLSX.utils.book_append_sheet(wb, ws, cleanSheetName);
      });

      XLSX.writeFile(wb, `Compliances_Master_Report_${todayStr}.xlsx`);
      toast.success('Compliance-wise Excel report downloaded successfully!');
    } catch (e) {
      toast.error('Excel export failed: ' + e.message);
    } finally {
      setExporting(false);
    }
  }

  // Quick export single compliance's clients
  async function exportSingleCompliance(comp) {
    try {
      const XLSX = await import('xlsx');
      const wb = XLSX.utils.book_new();
      const appClients = clients.filter(cl => Array.isArray(cl.applicableCompliances) && cl.applicableCompliances.includes(comp.id));
      const rows = appClients.map((cl, idx) => {
        const statusInfo = getClientReviewStatus(cl);
        return {
          'S.No': idx + 1,
          'Client Name': cl.name,
          'Company': cl.company || '-',
          'GSTIN': cl.gstin || '-',
          'PAN': cl.pan || '-',
          'Phone': cl.phone || '-',
          'Email': cl.email || '-',
          'Assigned Staff': getUserName(cl.complianceAssignedTo || cl.assignedTo),
          'Last Reviewed On': cl.lastReviewedOn || 'Never',
          'Next Review Due Date': cl.nextReviewDate || '-',
          'Review Status': statusInfo.label,
        };
      });

      const ws = XLSX.utils.json_to_sheet(rows.length ? rows : [{ Notice: `No clients applicable for ${comp.name}` }]);
      XLSX.utils.book_append_sheet(wb, ws, comp.name.slice(0, 28));
      XLSX.writeFile(wb, `${comp.name.replace(/\s+/g, '_')}_Applicable_Clients_${todayStr}.xlsx`);
      toast.success(`Exported ${appClients.length} clients for ${comp.name}`);
    } catch (e) {
      toast.error('Export failed: ' + e.message);
    }
  }

  // Count due clients
  const dueCount = useMemo(() => {
    return clients.filter(c => c.isReviewDue).length;
  }, [clients]);

  return (
    <div className="space-y-5">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
            <ClipboardCheck className="w-7 h-7 text-indigo-600" />
            Compliances Matrix & Periodic Review
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Client-wise applicability tracking, periodic review scheduling & automated review task generation
          </p>
        </div>
        <div className="flex items-center flex-wrap gap-2">
          {dueCount > 0 && (
            <Button
              variant="destructive"
              size="sm"
              onClick={syncReviewTasks}
              disabled={syncingTasks}
              className="shadow-sm animate-pulse"
              title="Automatically create tasks for all clients due for review"
            >
              {syncingTasks ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <CalendarClock className="w-4 h-4 mr-1" />}
              ⚡ Auto-Create Due Tasks ({dueCount})
            </Button>
          )}

          <Button
            variant="outline"
            size="sm"
            onClick={exportComplianceWiseExcel}
            disabled={exporting}
            className="border-emerald-300 text-emerald-800 hover:bg-emerald-50 shadow-sm"
            title="Download multi-sheet compliance-wise workbook"
          >
            {exporting ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <FileSpreadsheet className="w-4 h-4 mr-1 text-emerald-600" />}
            Export Excel (Compliance-Wise)
          </Button>

          {canManageCompliances && (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setManageCompliancesModalOpen(true)}
                className="border-slate-300 text-slate-700 hover:bg-slate-50 shadow-sm"
                title="Manage all standard & custom compliances, remove or restore columns"
              >
                <SlidersHorizontal className="w-4 h-4 mr-1 text-slate-600" />
                Manage Compliances
              </Button>

              <Button
                variant="outline"
                size="sm"
                onClick={() => { setEditingCompliance(null); setColumnModalOpen(true); }}
                className="border-indigo-300 text-indigo-700 hover:bg-indigo-50 shadow-sm"
              >
                <Plus className="w-4 h-4 mr-1 text-indigo-600" />
                + Add Compliance Column
              </Button>
            </>
          )}

          <Button
            size="sm"
            onClick={() => setAddClientModalOpen(true)}
            className="bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm"
          >
            <Plus className="w-4 h-4 mr-1" />
            + Add Client
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <Card className="p-3 bg-white shadow-sm border border-slate-200">
          <div className="text-xs font-medium text-slate-500 uppercase">Clients Tracked</div>
          <div className="text-2xl font-bold text-slate-900 mt-1">{clients.length}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Rows in matrix</div>
        </Card>

        <Card className="p-3 bg-white shadow-sm border border-slate-200">
          <div className="text-xs font-medium text-slate-500 uppercase">Compliances</div>
          <div className="text-2xl font-bold text-indigo-600 mt-1">{compliances.length}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Active column types</div>
        </Card>

        <Card
          className={`p-3 bg-white shadow-sm border cursor-pointer transition-all ${filterStatus === 'due' ? 'border-red-500 ring-2 ring-red-200' : 'border-slate-200 hover:border-red-300'}`}
          onClick={() => setFilterStatus(filterStatus === 'due' ? 'all' : 'due')}
          title="Click to filter due clients"
        >
          <div className="text-xs font-medium text-red-600 uppercase flex items-center justify-between">
            <span>Due for Review</span>
            <AlertTriangle className="w-3.5 h-3.5 text-red-500" />
          </div>
          <div className="text-2xl font-bold text-red-600 mt-1">{dueCount}</div>
          <div className="text-[11px] text-red-500 mt-0.5">
            {dueCount > 0 ? 'Next review date <= today' : 'All up to date'}
          </div>
        </Card>

        <Card
          className={`p-3 bg-white shadow-sm border cursor-pointer transition-all ${filterStatus === 'soon' ? 'border-amber-500 ring-2 ring-amber-200' : 'border-slate-200 hover:border-amber-300'}`}
          onClick={() => setFilterStatus(filterStatus === 'soon' ? 'all' : 'soon')}
          title="Click to filter due soon clients"
        >
          <div className="text-xs font-medium text-amber-600 uppercase flex items-center justify-between">
            <span>Due in &lt; 7 Days</span>
            <Clock className="w-3.5 h-3.5 text-amber-500" />
          </div>
          <div className="text-2xl font-bold text-amber-600 mt-1">
            {clients.filter(cl => {
              if (cl.isReviewDue || !cl.nextReviewDate) return false;
              const d = Math.ceil((new Date(cl.nextReviewDate) - new Date(todayStr)) / (1000 * 60 * 60 * 24));
              return d <= 7 && d >= 0;
            }).length}
          </div>
          <div className="text-[11px] text-amber-600 mt-0.5">Upcoming reviews</div>
        </Card>

        <Card
          className={`p-3 bg-white shadow-sm border cursor-pointer transition-all ${filterStatus === 'uptodate' ? 'border-emerald-500 ring-2 ring-emerald-200' : 'border-slate-200 hover:border-emerald-300'}`}
          onClick={() => setFilterStatus(filterStatus === 'uptodate' ? 'all' : 'uptodate')}
          title="Click to filter up-to-date clients"
        >
          <div className="text-xs font-medium text-emerald-600 uppercase flex items-center justify-between">
            <span>Up to Date</span>
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
          </div>
          <div className="text-2xl font-bold text-emerald-600 mt-1">
            {clients.filter(cl => {
              if (cl.isReviewDue || !cl.nextReviewDate) return false;
              const d = Math.ceil((new Date(cl.nextReviewDate) - new Date(todayStr)) / (1000 * 60 * 60 * 24));
              return d > 7;
            }).length}
          </div>
          <div className="text-[11px] text-emerald-600 mt-0.5">Within validity</div>
        </Card>
      </div>

      {/* Review Due Alert Banner */}
      {dueCount > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-red-100 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5 text-red-600" />
            </div>
            <div>
              <div className="font-semibold text-red-900 text-sm">
                {dueCount} client{dueCount > 1 ? 's are' : ' is'} due for periodic compliance review
              </div>
              <div className="text-xs text-red-700 mt-0.5">
                The next review date has arrived or passed today. Generate tasks to assign the review to the designated staff member.
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 self-end sm:self-center">
            <Button
              size="sm"
              variant="outline"
              className="text-red-700 border-red-300 hover:bg-red-100 text-xs"
              onClick={() => setFilterStatus('due')}
            >
              Filter Due ({dueCount})
            </Button>
            <Button
              size="sm"
              className="bg-red-600 hover:bg-red-700 text-white text-xs font-medium shadow-sm"
              onClick={syncReviewTasks}
              disabled={syncingTasks}
            >
              {syncingTasks ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <CalendarClock className="w-3.5 h-3.5 mr-1" />}
              Auto-Create Review Tasks
            </Button>
          </div>
        </div>
      )}

      {/* Search & Filter Toolbar */}
      <Card className="p-3.5 bg-white shadow-sm border border-slate-200">
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3 justify-between">
          <div className="flex flex-1 items-center gap-2">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
              <Input
                placeholder="Search clients, company, GSTIN, PAN..."
                className="pl-9 h-9 text-sm"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
              />
            </div>

            <Select value={filterCompliance} onValueChange={setFilterCompliance}>
              <SelectTrigger className="w-[180px] h-9 text-xs">
                <SelectValue placeholder="All Compliances" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Compliances</SelectItem>
                {compliances.map(c => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name} ({c.clientCount || 0})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="w-[170px] h-9 text-xs">
                <SelectValue placeholder="All Statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Review Statuses</SelectItem>
                <SelectItem value="due">🔴 Due for Review</SelectItem>
                <SelectItem value="soon">🟡 Due in &lt; 7 Days</SelectItem>
                <SelectItem value="uptodate">🟢 Up to Date</SelectItem>
                <SelectItem value="unscheduled">⚪ Not Scheduled</SelectItem>
              </SelectContent>
            </Select>

            <Select value={filterAssignee} onValueChange={setFilterAssignee}>
              <SelectTrigger className="w-[160px] h-9 text-xs">
                <SelectValue placeholder="All Assignees" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Assignees</SelectItem>
                <SelectItem value="unassigned">Unassigned</SelectItem>
                {usersList.map(u => (
                  <SelectItem key={u.id} value={u.id}>
                    {u.name} ({u.role})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-2 justify-end">
            {(searchQuery || filterCompliance !== 'all' || filterStatus !== 'all' || filterAssignee !== 'all') && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearchQuery('');
                  setFilterCompliance('all');
                  setFilterStatus('all');
                  setFilterAssignee('all');
                }}
                className="text-xs text-slate-500 hover:text-slate-900"
              >
                Reset Filters
              </Button>
            )}

            <Button
              variant="outline"
              size="sm"
              onClick={loadData}
              disabled={loading}
              className="h-9 text-xs"
              title="Refresh matrix data"
            >
              <RefreshCw className={`w-3.5 h-3.5 mr-1 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
        </div>
      </Card>

      {/* The Matrix Table */}
      <Card className="border border-slate-200 shadow-sm overflow-hidden bg-white">
        <div className="overflow-x-auto max-h-[calc(100vh-320px)] overflow-y-auto">
          <Table className="relative w-full border-collapse">
            <TableHeader className="bg-slate-100 sticky top-0 z-20 shadow-sm">
              <TableRow className="border-b border-slate-200 hover:bg-slate-100">
                <TableHead className="w-12 text-center text-xs font-semibold text-slate-600 bg-slate-100 sticky left-0 z-30 border-r border-slate-200">
                  #
                </TableHead>
                <TableHead className="min-w-[220px] text-xs font-semibold text-slate-700 bg-slate-100 sticky left-12 z-30 border-r border-slate-200">
                  Client & Business
                </TableHead>

                {/* Dynamic Compliance Column Headers */}
                {compliances.map((comp) => (
                  <TableHead
                    key={comp.id}
                    className="min-w-[130px] text-center px-2 py-3 border-r border-slate-200 bg-slate-100"
                  >
                    <div className="flex flex-col items-center justify-center gap-1">
                      <div className="flex items-center gap-1 font-semibold text-slate-800 text-xs">
                        <span>{comp.name}</span>
                        {comp.frequency && (
                          <span className="text-[10px] px-1.5 py-0.2 bg-indigo-50 text-indigo-700 rounded font-normal capitalize">
                            {comp.frequency}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                        <span className="font-medium text-slate-600">
                          {comp.clientCount || 0} clients
                        </span>
                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => exportSingleCompliance(comp)}
                            title={`Export ${comp.name} clients to Excel`}
                            className="p-1 hover:text-emerald-600 rounded"
                          >
                            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                          </button>
                          {canManageCompliances && (
                            <>
                              <button
                                type="button"
                                onClick={() => { setEditingCompliance(comp); setColumnModalOpen(true); }}
                                title="Edit compliance details"
                                className="p-1 hover:text-indigo-600 rounded"
                              >
                                <Edit className="w-3 h-3 text-slate-400" />
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteCompliance(comp)}
                                title="Delete compliance column"
                                className="p-1 hover:text-red-600 rounded"
                              >
                                <Trash2 className="w-3 h-3 text-red-400" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </TableHead>
                ))}

                <TableHead className="min-w-[180px] text-xs font-semibold text-slate-700 border-r border-slate-200 bg-slate-100">
                  Assigned To
                </TableHead>
                <TableHead className="min-w-[160px] text-xs font-semibold text-slate-700 border-r border-slate-200 bg-slate-100">
                  Last Reviewed On
                </TableHead>
                <TableHead className="min-w-[150px] text-xs font-semibold text-slate-700 border-r border-slate-200 bg-slate-100">
                  Auto Review Period
                </TableHead>
                <TableHead className="min-w-[170px] text-xs font-semibold text-slate-700 border-r border-slate-200 bg-slate-100">
                  Next Review Due
                </TableHead>
                <TableHead className="min-w-[130px] text-right text-xs font-semibold text-slate-700 bg-slate-100">
                  Actions
                </TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={compliances.length + 6} className="h-48 text-center text-slate-500">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto text-indigo-600 mb-2" />
                    Loading compliance matrix...
                  </TableCell>
                </TableRow>
              ) : filteredClients.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={compliances.length + 6} className="h-48 text-center text-slate-500">
                    <div className="max-w-md mx-auto space-y-2">
                      <ClipboardCheck className="w-10 h-10 mx-auto text-slate-300" />
                      <div className="font-semibold text-slate-700">
                        {clients.length === 0
                          ? 'No clients enabled for compliance tracking yet'
                          : 'No matching clients found'}
                      </div>
                      <p className="text-xs text-slate-400">
                        {clients.length === 0
                          ? 'Only clients you manually enable with compliances ticked appear in this tab. Click "+ Add / Enable Client" to choose existing PMS clients or create a new one.'
                          : 'Try adjusting your search query or filters above.'}
                      </p>
                      {clients.length === 0 && (
                        <Button size="sm" onClick={() => setAddClientModalOpen(true)} className="mt-2 bg-indigo-600 hover:bg-indigo-700 text-white">
                          <Plus className="w-4 h-4 mr-1" /> Add / Enable Client
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                filteredClients.map((client, index) => {
                  const statusInfo = getClientReviewStatus(client);
                  const isUpdating = updatingClientIds.has(client.id);
                  const appCount = (client.applicableCompliances || []).length;

                  return (
                    <TableRow
                      key={client.id}
                      className={`border-b border-slate-100 hover:bg-slate-50/80 transition-colors ${client.isReviewDue ? 'bg-red-50/20' : ''}`}
                    >
                      {/* S.No */}
                      <TableCell className="text-center text-xs text-slate-500 font-mono sticky left-0 z-10 bg-white border-r border-slate-200">
                        {index + 1}
                      </TableCell>

                      {/* Client Info (Sticky Column) */}
                      <TableCell className="sticky left-12 z-10 bg-white border-r border-slate-200 py-2.5">
                        <div className="flex flex-col">
                          <div className="font-semibold text-slate-900 text-sm flex items-center gap-1.5">
                            <span>{client.name}</span>
                            <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 bg-slate-50 text-slate-600 border-slate-200 font-normal">
                              {appCount}/{compliances.length}
                            </Badge>
                          </div>
                          {client.company && (
                            <div className="text-xs text-slate-500 truncate max-w-[200px]">
                              {client.company}
                            </div>
                          )}
                          <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-400 font-mono">
                            {client.gstin && <span>GST: {client.gstin}</span>}
                            {client.pan && <span>PAN: {client.pan}</span>}
                          </div>
                        </div>
                      </TableCell>

                      {/* Compliance Columns: Interactive Checkboxes */}
                      {compliances.map((comp) => {
                        const isApplicable = Array.isArray(client.applicableCompliances) && client.applicableCompliances.includes(comp.id);
                        return (
                          <TableCell
                            key={comp.id}
                            className={`text-center px-2 py-2 border-r border-slate-100 ${isApplicable ? 'bg-indigo-50/20' : ''}`}
                          >
                            <div className="flex items-center justify-center">
                              <label
                                className={`flex items-center justify-center w-7 h-7 rounded-md cursor-pointer transition-all ${
                                  isApplicable
                                    ? 'bg-indigo-50 border border-indigo-300 text-indigo-700 shadow-xs'
                                    : 'hover:bg-slate-100 border border-transparent'
                                }`}
                                title={`${comp.name} is ${isApplicable ? 'Applicable' : 'Not Applicable'} for ${client.name}. Click to toggle.`}
                              >
                                <Checkbox
                                  checked={isApplicable}
                                  onCheckedChange={() => toggleApplicability(client, comp.id)}
                                  className="w-4 h-4 border-slate-300 data-[state=checked]:bg-indigo-600 data-[state=checked]:border-indigo-600"
                                />
                              </label>
                            </div>
                          </TableCell>
                        );
                      })}

                      {/* Column: Assigned To */}
                      <TableCell className="border-r border-slate-100 py-2">
                        <Select
                          value={client.complianceAssignedTo || client.assignedTo || 'unassigned'}
                          onValueChange={(val) => {
                            const newAssigned = val === 'unassigned' ? '' : val;
                            updateClientSetting(client.id, { complianceAssignedTo: newAssigned });
                          }}
                        >
                          <SelectTrigger className="h-8 text-xs bg-white border-slate-200">
                            <SelectValue placeholder="Assign staff..." />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="unassigned" className="text-slate-400 italic">
                              Unassigned
                            </SelectItem>
                            {usersList.map((u) => (
                              <SelectItem key={u.id} value={u.id} className="text-xs">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-medium">{u.name}</span>
                                  <span className="text-[10px] text-slate-400 capitalize">({u.role})</span>
                                </div>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </TableCell>

                      {/* Column: Last Reviewed On */}
                      <TableCell className="border-r border-slate-100 py-2">
                        <div className="flex items-center gap-1.5">
                          <Input
                            type="date"
                            value={client.lastReviewedOn || ''}
                            onChange={(e) => {
                              updateClientSetting(client.id, { lastReviewedOn: e.target.value });
                            }}
                            className="h-8 text-xs font-mono px-2 bg-white border-slate-200 w-32"
                          />
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="h-8 px-2 text-[11px] text-indigo-600 hover:bg-indigo-50 font-medium"
                            onClick={() => updateClientSetting(client.id, { lastReviewedOn: todayStr })}
                            title="Set last reviewed to today"
                          >
                            Today
                          </Button>
                        </div>
                      </TableCell>

                      {/* Column: Auto Review Period in Months */}
                      <TableCell className="border-r border-slate-100 py-2">
                        <Select
                          value={String(client.autoReviewPeriodMonths || 3)}
                          onValueChange={(val) => {
                            updateClientSetting(client.id, { autoReviewPeriodMonths: Number(val) });
                          }}
                        >
                          <SelectTrigger className="h-8 text-xs bg-white border-slate-200">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="1">1 Month (Monthly)</SelectItem>
                            <SelectItem value="2">2 Months (Bi-monthly)</SelectItem>
                            <SelectItem value="3">3 Months (Quarterly)</SelectItem>
                            <SelectItem value="6">6 Months (Half-yearly)</SelectItem>
                            <SelectItem value="12">12 Months (Yearly)</SelectItem>
                          </SelectContent>
                        </Select>
                      </TableCell>

                      {/* Column: Next Review Due Date & Status */}
                      <TableCell className="border-r border-slate-100 py-2">
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center gap-1.5">
                            <Badge variant={statusInfo.variant} className={`text-[11px] px-2 py-0.5 ${statusInfo.className}`}>
                              {statusInfo.label}
                            </Badge>
                          </div>
                          {client.nextReviewDate && (
                            <div className="text-[11px] text-slate-500 font-mono">
                              Due: {new Date(client.nextReviewDate).toLocaleDateString()}
                            </div>
                          )}
                          {client.pendingReviewTask && (
                            <div className="text-[10px] text-amber-700 font-medium flex items-center gap-1 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                              <ClipboardCheck className="w-3 h-3 text-amber-600" />
                              <span>Review Task Pending</span>
                            </div>
                          )}
                        </div>
                      </TableCell>

                      {/* Actions Column */}
                      <TableCell className="text-right py-2">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => markReviewedToday(client)}
                            className="h-8 text-xs text-emerald-700 hover:text-emerald-800 hover:bg-emerald-50 px-2"
                            title="Mark as reviewed today & advance next review date"
                          >
                            <Check className="w-3.5 h-3.5 mr-1 text-emerald-600" />
                            Reviewed
                          </Button>
                          {canManageCompliances && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => removeClientFromCompliance(client)}
                              className="h-8 text-xs text-red-600 hover:text-red-700 hover:bg-red-50 px-2"
                              title="Remove client from Compliances tab (disables compliance tracking for this client)"
                            >
                              <Trash2 className="w-3.5 h-3.5 mr-1 text-red-500" />
                              Remove
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>

        {/* Footer Summary Bar */}
        <div className="border-t border-slate-200 px-4 py-3 bg-slate-50 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-2">
          <div>
            Showing <span className="font-semibold text-slate-700">{filteredClients.length}</span> of <span className="font-semibold text-slate-700">{clients.length}</span> clients across <span className="font-semibold text-slate-700">{compliances.length}</span> compliance categories.
          </div>
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-red-500"></span>
              {dueCount} Due for Review
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
              {clients.length - dueCount} Up to Date
            </span>
          </div>
        </div>
      </Card>

      {/* Modal: Add / Edit Compliance Column */}
      {columnModalOpen && (
        <ComplianceColumnDialog
          initial={editingCompliance}
          onClose={() => { setColumnModalOpen(false); setEditingCompliance(null); }}
          onSaved={() => { setColumnModalOpen(false); setEditingCompliance(null); loadData(); }}
        />
      )}

      {/* Modal: Manage Compliances & Standard Compliances Library */}
      {manageCompliancesModalOpen && (
        <ManageCompliancesDialog
          compliances={compliances}
          onClose={() => setManageCompliancesModalOpen(false)}
          onRefresh={() => loadData()}
          onEdit={(comp) => {
            setManageCompliancesModalOpen(false);
            setEditingCompliance(comp);
            setColumnModalOpen(true);
          }}
          onAddNew={() => {
            setManageCompliancesModalOpen(false);
            setEditingCompliance(null);
            setColumnModalOpen(true);
          }}
        />
      )}

      {/* Modal: Add Client to Compliance Matrix */}
      {addClientModalOpen && (
        <AddClientToMatrixDialog
          compliances={compliances}
          users={usersList}
          allOrgClients={allOrgClients}
          todayStr={todayStr}
          onClose={() => setAddClientModalOpen(false)}
          onSaved={() => { setAddClientModalOpen(false); loadData(); }}
        />
      )}
    </div>
  );
}

// Modal: Create or Edit Compliance Column Header
function ComplianceColumnDialog({ initial, onClose, onSaved }) {
  const { call } = useApi();
  const [f, setF] = useState(
    initial || {
      name: '',
      code: '',
      description: '',
      frequency: 'monthly',
      order: 10,
    }
  );
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!f.name.trim()) return toast.error('Compliance name is required');
    setSaving(true);
    try {
      if (initial) {
        await call(`compliances/${initial.id}`, { method: 'PUT', body: f });
        toast.success(`Compliance column "${f.name}" updated`);
      } else {
        await call('compliances', { method: 'POST', body: f });
        toast.success(`Compliance column "${f.name}" added to matrix`);
      }
      onSaved();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!initial) return;
    const isStd = initial.isStandard;
    const confirmMsg = isStd
      ? `Are you sure you want to remove the standard compliance "${initial.name}"?\n\nIt will be removed as a column in the matrix and unchecked from all clients. You can restore it anytime from "Manage Compliances".`
      : `Are you sure you want to delete the compliance column "${initial.name}"?\n\nIt will be removed as a column in the matrix and unchecked from all clients.`;
    if (!confirm(confirmMsg)) return;

    setDeleting(true);
    try {
      await call(`compliances/${initial.id}`, { method: 'DELETE' });
      toast.success(`Compliance "${initial.name}" removed successfully`);
      onSaved();
    } catch (e) {
      toast.error('Failed to remove compliance: ' + e.message);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-md w-[95vw] p-5">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle>{initial ? 'Edit Compliance Column' : 'Add Compliance Column'}</DialogTitle>
            {initial?.isStandard && (
              <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200 text-[11px] font-normal">
                Standard Compliance
              </Badge>
            )}
          </div>
          <DialogDescription>
            {initial?.isStandard
              ? 'This is a standard compliance column. You can update its details or remove it from the matrix anytime.'
              : 'This compliance appears as a column header in the matrix with checkboxes for all clients.'}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-3.5 mt-2">
          <Field label="Compliance Name * (e.g. GST, TDS, ROC / MCA, Advance Tax, PT)">
            <Input
              value={f.name}
              onChange={e => setF({ ...f, name: e.target.value })}
              placeholder="e.g. GST / GSTR-3B"
              required
            />
          </Field>

          <Field label="Short Code / Column Label (e.g. GST, TDS, ROC)">
            <Input
              value={f.code || ''}
              onChange={e => setF({ ...f, code: e.target.value.toUpperCase() })}
              placeholder="e.g. GST"
            />
          </Field>

          <Field label="Filing Frequency">
            <Select value={f.frequency} onValueChange={v => setF({ ...f, frequency: v })}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="monthly">Monthly</SelectItem>
                <SelectItem value="quarterly">Quarterly</SelectItem>
                <SelectItem value="half-yearly">Half-Yearly</SelectItem>
                <SelectItem value="yearly">Yearly / Annual</SelectItem>
                <SelectItem value="one-time">One-Time / As Applicable</SelectItem>
              </SelectContent>
            </Select>
          </Field>

          <Field label="Description & Notes">
            <Textarea
              rows={2}
              value={f.description || ''}
              onChange={e => setF({ ...f, description: e.target.value })}
              placeholder="Filing rules, applicable forms or statutory requirements..."
            />
          </Field>

          <DialogFooter className="mt-4 flex flex-row items-center justify-between gap-2">
            {initial ? (
              <Button
                type="button"
                variant="destructive"
                disabled={saving || deleting}
                onClick={handleDelete}
                className="bg-red-600 hover:bg-red-700 text-white mr-auto"
                title="Remove this compliance column"
              >
                {deleting ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Trash2 className="w-4 h-4 mr-1" />}
                Remove Column
              </Button>
            ) : <div />}
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" onClick={onClose} disabled={saving || deleting}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving || deleting} className="bg-indigo-600 hover:bg-indigo-700">
                {saving ? 'Saving...' : initial ? 'Update Column' : 'Add Column to Matrix'}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// Modal: Manage Compliances & Standard Compliances Library
function ManageCompliancesDialog({ compliances, onClose, onRefresh, onEdit, onAddNew }) {
  const { call } = useApi();
  const [tab, setTab] = useState('active'); // 'active' | 'library'
  const [busyCode, setBusyCode] = useState(null);
  const [busyAll, setBusyAll] = useState(false);

  const STANDARD_LIBRARY = [
    { code: 'GST', name: 'GST', description: 'GSTR-1, GSTR-3B & Annual GSTR-9 Filings', frequency: 'monthly' },
    { code: 'TDS', name: 'TDS', description: 'TDS Payment & Quarterly 24Q/26Q/27Q Returns', frequency: 'quarterly' },
    { code: 'ITR', name: 'Income Tax (ITR)', description: 'Annual Income Tax Return & Tax Audit', frequency: 'yearly' },
    { code: 'ROC', name: 'ROC / MCA', description: 'AOC-4, MGT-7, DIR-3 KYC & Company Compliances', frequency: 'yearly' },
    { code: 'PF/ESI', name: 'PF & ESIC', description: 'Monthly PF ECR Challans & ESIC Returns', frequency: 'monthly' },
    { code: 'ADV_TAX', name: 'Advance Tax', description: 'Quarterly Advance Tax Estimation & Payment', frequency: 'quarterly' },
    { code: 'AUDIT', name: 'Statutory Audit', description: 'Annual Books Audit & Financials Finalization', frequency: 'yearly' },
    { code: 'PT', name: 'Professional Tax (PT)', description: 'Monthly/Annual Professional Tax Returns & Challans', frequency: 'monthly' },
    { code: 'FEMA', name: 'FEMA / RBI', description: 'FLA Return, FC-GPR, APR & Foreign Inward Remittance', frequency: 'yearly' },
    { code: 'TP', name: 'Transfer Pricing', description: 'Form 3CEB & Transfer Pricing Study Report', frequency: 'yearly' },
  ];

  function getActiveStandard(item) {
    return compliances.find(
      c => (c.code && c.code.toUpperCase() === item.code.toUpperCase()) ||
           (c.name && c.name.toLowerCase() === item.name.toLowerCase())
    );
  }

  // Remove a compliance
  async function handleRemove(comp) {
    const isStd = comp.isStandard || STANDARD_LIBRARY.some(s => s.code === comp.code);
    const msg = isStd
      ? `Remove standard compliance "${comp.name}"?\n\nIt will be removed as a column in the matrix and unchecked from all clients. You can restore it anytime from the Standard Compliances library tab.`
      : `Delete compliance column "${comp.name}"?\n\nIt will be permanently removed as a column and unchecked from all clients.`;
    if (!confirm(msg)) return;

    setBusyCode(comp.id);
    try {
      await call(`compliances/${comp.id}`, { method: 'DELETE' });
      toast.success(`Removed "${comp.name}" from compliance matrix.`);
      onRefresh();
    } catch (e) {
      toast.error('Failed to remove: ' + e.message);
    } finally {
      setBusyCode(null);
    }
  }

  // Restore/Add a standard compliance
  async function handleAddStandard(std) {
    setBusyCode(std.code);
    try {
      await call('compliances/restore-standard', { method: 'POST', body: { code: std.code } });
      toast.success(`Standard compliance "${std.name}" added to matrix.`);
      onRefresh();
    } catch (e) {
      toast.error('Failed to add: ' + e.message);
    } finally {
      setBusyCode(null);
    }
  }

  // Remove all standard compliances
  async function handleRemoveAllStandard() {
    if (!confirm('Remove ALL standard compliances from your matrix?\n\nThis will remove GST, TDS, ITR, ROC, PF & ESIC, Advance Tax, Statutory Audit etc. from your matrix columns. Any custom columns you created will remain.')) return;
    setBusyAll(true);
    try {
      const res = await call('compliances/all-standard', { method: 'DELETE' });
      toast.success(`Removed ${res.deletedCount || 'all'} standard compliances.`);
      onRefresh();
    } catch (e) {
      toast.error('Failed to remove: ' + e.message);
    } finally {
      setBusyAll(false);
    }
  }

  // Restore all standard compliances
  async function handleRestoreAllStandard() {
    setBusyAll(true);
    try {
      const res = await call('compliances/restore-standard', { method: 'POST', body: {} });
      toast.success(`Restored standard compliances (${res.addedCount || 'all'} added to matrix).`);
      onRefresh();
    } catch (e) {
      toast.error('Failed to restore: ' + e.message);
    } finally {
      setBusyAll(false);
    }
  }

  const standardCompliancesInMatrix = compliances.filter(c => c.isStandard || STANDARD_LIBRARY.some(s => s.code === c.code));

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-3xl w-[95vw] p-5 max-h-[90vh] flex flex-col">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle className="flex items-center gap-2">
              <SlidersHorizontal className="w-5 h-5 text-indigo-600" />
              Manage Compliances & Column Library
            </DialogTitle>
          </div>
          <DialogDescription>
            Configure active compliance columns, remove standard or custom compliances, and add standard compliance templates with one click.
          </DialogDescription>
        </DialogHeader>

        {/* Tab Switcher & Quick Actions */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-200 pb-3 pt-2">
          <div className="flex items-center gap-2">
            <Button
              variant={tab === 'active' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setTab('active')}
              className={tab === 'active' ? 'bg-indigo-600 text-white' : ''}
            >
              Active Columns ({compliances.length})
            </Button>
            <Button
              variant={tab === 'library' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setTab('library')}
              className={tab === 'library' ? 'bg-indigo-600 text-white' : ''}
            >
              Standard Compliances Library ({STANDARD_LIBRARY.length})
            </Button>
          </div>

          <div className="flex items-center gap-2">
            {tab === 'active' && standardCompliancesInMatrix.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleRemoveAllStandard}
                disabled={busyAll}
                className="text-red-700 border-red-200 hover:bg-red-50 text-xs"
                title="Remove all standard compliances from matrix"
              >
                {busyAll ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <Trash2 className="w-3.5 h-3.5 mr-1 text-red-500" />}
                Remove All Standard
              </Button>
            )}
            {tab === 'library' && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleRestoreAllStandard}
                disabled={busyAll}
                className="text-indigo-700 border-indigo-200 hover:bg-indigo-50 text-xs"
                title="Restore all 10 standard compliances to matrix"
              >
                {busyAll ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <RotateCcw className="w-3.5 h-3.5 mr-1 text-indigo-500" />}
                Restore All Standard
              </Button>
            )}
            <Button
              size="sm"
              onClick={onAddNew}
              className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs"
            >
              <Plus className="w-3.5 h-3.5 mr-1" />
              + Custom Column
            </Button>
          </div>
        </div>

        {/* Tab Content */}
        <div className="flex-1 overflow-y-auto py-3 space-y-3">
          {tab === 'active' && (
            <div className="space-y-2.5">
              {compliances.length === 0 ? (
                <div className="p-8 text-center border border-dashed rounded-lg text-slate-500 space-y-2">
                  <ClipboardCheck className="w-8 h-8 mx-auto text-slate-300" />
                  <div className="font-semibold text-slate-700">No active compliance columns</div>
                  <p className="text-xs text-slate-400">
                    All compliance columns have been removed. You can restore standard compliances from the Library tab or add a custom column.
                  </p>
                  <Button size="sm" onClick={handleRestoreAllStandard} className="mt-2 bg-indigo-600 text-white">
                    <RotateCcw className="w-3.5 h-3.5 mr-1" /> Restore Standard Compliances
                  </Button>
                </div>
              ) : (
                compliances.map((comp) => {
                  const isStd = comp.isStandard || STANDARD_LIBRARY.some(s => s.code === comp.code);
                  const isBusy = busyCode === comp.id;

                  return (
                    <div
                      key={comp.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between p-3 rounded-lg border border-slate-200 bg-white hover:border-slate-300 shadow-sm gap-2"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-900 text-sm">{comp.name}</span>
                          {comp.code && (
                            <Badge variant="outline" className="font-mono text-[10px] px-1.5 py-0 bg-slate-50 text-slate-700">
                              {comp.code}
                            </Badge>
                          )}
                          {isStd ? (
                            <Badge variant="outline" className="text-[10px] px-1.5 py-0 bg-blue-50 text-blue-700 border-blue-200">
                              Standard Compliance
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-[10px] px-1.5 py-0 bg-purple-50 text-purple-700 border-purple-200">
                              Custom Column
                            </Badge>
                          )}
                          <span className="text-[11px] text-slate-400 capitalize">• {comp.frequency || 'Monthly'}</span>
                        </div>
                        <div className="text-xs text-slate-500 line-clamp-1">
                          {comp.description || 'No description provided'}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          Applied to <span className="font-semibold text-slate-600">{comp.clientCount || 0}</span> clients
                        </div>
                      </div>

                      <div className="flex items-center gap-2 self-end sm:self-center">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => onEdit(comp)}
                          className="h-8 text-xs text-slate-700"
                        >
                          <Edit className="w-3.5 h-3.5 mr-1" />
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => handleRemove(comp)}
                          disabled={isBusy || busyAll}
                          className="h-8 text-xs bg-red-50 text-red-700 border border-red-200 hover:bg-red-100 hover:text-red-800"
                          title={isStd ? "Remove standard compliance" : "Delete custom compliance"}
                        >
                          {isBusy ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <Trash2 className="w-3.5 h-3.5 mr-1 text-red-600" />}
                          Remove
                        </Button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {tab === 'library' && (
            <div className="space-y-3">
              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 text-xs text-slate-600 flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                <div>
                  <strong>Standard Compliances Library:</strong> Recognized statutory and regulatory compliance categories for Chartered Accountants and tax consultants. You can remove standard compliances whenever you want, and restore them with one click.
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {STANDARD_LIBRARY.map((std) => {
                  const activeComp = getActiveStandard(std);
                  const isPresent = !!activeComp;
                  const isBusy = busyCode === std.code || (activeComp && busyCode === activeComp.id);

                  return (
                    <div
                      key={std.code}
                      className={`p-3 rounded-lg border transition-all ${
                        isPresent
                          ? 'bg-emerald-50/20 border-emerald-200'
                          : 'bg-white border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-1.5 font-semibold text-sm text-slate-900">
                            <span>{std.name}</span>
                            <Badge variant="outline" className="font-mono text-[10px] px-1.5 py-0 bg-slate-100">
                              {std.code}
                            </Badge>
                            <span className="text-[11px] text-slate-400 font-normal capitalize">• {std.frequency}</span>
                          </div>
                          <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                            {std.description}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between mt-3 pt-2 border-t border-slate-100 text-xs">
                        {isPresent ? (
                          <>
                            <span className="text-emerald-700 font-medium flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                              Active in Matrix ({activeComp.clientCount || 0} clients)
                            </span>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleRemove(activeComp)}
                              disabled={isBusy || busyAll}
                              className="h-7 text-xs text-red-600 border-red-200 hover:bg-red-50 hover:text-red-700"
                              title="Remove standard compliance from matrix"
                            >
                              {isBusy ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <Trash2 className="w-3.5 h-3.5 mr-1" />}
                              Remove
                            </Button>
                          </>
                        ) : (
                          <>
                            <span className="text-slate-400 italic">Not in matrix</span>
                            <Button
                              size="sm"
                              onClick={() => handleAddStandard(std)}
                              disabled={isBusy || busyAll}
                              className="h-7 text-xs bg-indigo-600 hover:bg-indigo-700 text-white"
                            >
                              {isBusy ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <Plus className="w-3.5 h-3.5 mr-1" />}
                              Add to Matrix
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="border-t border-slate-200 pt-3">
          <Button type="button" variant="outline" onClick={onClose}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// Modal: Add Client to Compliance Matrix (create new or add existing)
function AddClientToMatrixDialog({ compliances, users, allOrgClients = [], todayStr, onClose, onSaved }) {
  const { call } = useApi();
  const [mode, setMode] = useState('new'); // 'new' | 'existing'
  const [existingClients, setExistingClients] = useState(allOrgClients || []);
  const [selectedExistingId, setSelectedExistingId] = useState('');
  const [loadingExisting, setLoadingExisting] = useState(false);

  // New Client Form
  const [name, setName] = useState('');
  const [company, setCompany] = useState('');
  const [gstin, setGstin] = useState('');
  const [pan, setPan] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  const [lastReviewedOn, setLastReviewedOn] = useState(todayStr);
  const [autoReviewPeriodMonths, setAutoReviewPeriodMonths] = useState(3);
  const [applicableCompliances, setApplicableCompliances] = useState([]);
  const [saving, setSaving] = useState(false);

  // Fetch all existing clients for selection if not supplied
  useEffect(() => {
    if (allOrgClients && allOrgClients.length > 0) {
      setExistingClients(allOrgClients);
      return;
    }
    async function fetchClients() {
      setLoadingExisting(true);
      try {
        const res = await call('clients?limit=500');
        setExistingClients(res.clients || []);
      } catch (e) {
        console.error(e);
      } finally {
        setLoadingExisting(false);
      }
    }
    fetchClients();
  }, [allOrgClients]);

  function toggleComp(id) {
    setApplicableCompliances(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  }

  async function handleSaveNew(e) {
    e.preventDefault();
    if (!name.trim()) return toast.error('Client name is required');
    if (applicableCompliances.length === 0) {
      return toast.error('Please tick at least one compliance to enable this client in the Compliances tab');
    }
    setSaving(true);
    try {
      // 1. Create client
      const res = await call('clients', {
        method: 'POST',
        body: {
          name: name.trim(),
          company: company.trim(),
          gstin: gstin.trim().toUpperCase(),
          pan: pan.trim().toUpperCase(),
          phone: phone.trim(),
          email: email.trim(),
          complianceEnabled: true,
          applicableCompliances,
        },
      });

      const newClient = res.client;
      // 2. Set compliance matrix settings for this client
      if (newClient && newClient.id) {
        await call('compliances/client-matrix', {
          method: 'PUT',
          body: {
            clientId: newClient.id,
            complianceEnabled: true,
            applicableCompliances,
            complianceAssignedTo: assignedTo,
            lastReviewedOn,
            autoReviewPeriodMonths: Number(autoReviewPeriodMonths),
            autoCreateTask: true,
          },
        });
      }

      toast.success(`Client "${name}" enabled and added to compliance matrix!`);
      onSaved();
    } catch (e) {
      toast.error('Failed to create client: ' + e.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleAddExisting(e) {
    e.preventDefault();
    if (!selectedExistingId) return toast.error('Please select a client');
    if (applicableCompliances.length === 0) {
      return toast.error('Please tick at least one compliance to enable this client in the Compliances tab');
    }
    setSaving(true);
    try {
      await call('compliances/client-matrix', {
        method: 'PUT',
        body: {
          clientId: selectedExistingId,
          complianceEnabled: true,
          applicableCompliances,
          complianceAssignedTo: assignedTo,
          lastReviewedOn,
          autoReviewPeriodMonths: Number(autoReviewPeriodMonths),
          autoCreateTask: true,
        },
      });
      const selectedClient = existingClients.find(c => c.id === selectedExistingId);
      toast.success(`Client "${selectedClient?.name || 'Selected'}" enabled in Compliances tab!`);
      onSaved();
    } catch (e) {
      toast.error('Failed to update client: ' + e.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-xl w-[95vw] max-h-[90vh] overflow-y-auto p-5">
        <DialogHeader>
          <DialogTitle>Add / Enable Client in Compliances</DialogTitle>
          <DialogDescription>
            Only clients with compliances ticked appear in this tab. Select an existing PMS client or register a new client to start tracking their compliance deadlines and reviews.
          </DialogDescription>
        </DialogHeader>

        {/* Mode selector */}
        <div className="flex border-b border-slate-200 mt-2">
          <button
            type="button"
            className={`py-2 px-4 text-xs font-semibold border-b-2 transition-colors ${
              mode === 'existing'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
            onClick={() => setMode('existing')}
          >
            Enable Existing PMS Client
          </button>
          <button
            type="button"
            className={`py-2 px-4 text-xs font-semibold border-b-2 transition-colors ${
              mode === 'new'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
            onClick={() => setMode('new')}
          >
            Create New Client
          </button>
        </div>

        {mode === 'new' ? (
          <form onSubmit={handleSaveNew} className="space-y-3.5 mt-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Client / Contact Name *">
                <Input
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="e.g. Rajesh Kumar"
                  required
                />
              </Field>
              <Field label="Company / Entity Name">
                <Input
                  value={company}
                  onChange={e => setCompany(e.target.value)}
                  placeholder="e.g. Apex Enterprises Pvt Ltd"
                />
              </Field>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="GSTIN">
                <Input
                  value={gstin}
                  onChange={e => setGstin(e.target.value.toUpperCase())}
                  placeholder="27AAAAA0000A1Z5"
                />
              </Field>
              <Field label="PAN">
                <Input
                  value={pan}
                  onChange={e => setPan(e.target.value.toUpperCase())}
                  placeholder="ABCDE1234F"
                />
              </Field>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Phone">
                <Input
                  value={phone}
                  onChange={e => setPhone(e.target.value)}
                  placeholder="9876543210"
                />
              </Field>
              <Field label="Email">
                <Input
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="client@example.com"
                />
              </Field>
            </div>

            <Separator />

            {/* Compliance applicability selection */}
            <div>
              <Label className="text-xs font-semibold text-slate-700 mb-1.5 block">
                Applicable Compliances * (Tick compliances that apply to this client):
              </Label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 border rounded-md p-2.5 bg-slate-50 max-h-36 overflow-y-auto">
                {compliances.map(comp => (
                  <label
                    key={comp.id}
                    className="flex items-center gap-2 text-xs font-medium cursor-pointer p-1 rounded hover:bg-white"
                  >
                    <Checkbox
                      checked={applicableCompliances.includes(comp.id)}
                      onCheckedChange={() => toggleComp(comp.id)}
                    />
                    <span>{comp.name}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Assignment & Review Settings */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Field label="Assigned Staff Member">
                <Select value={assignedTo} onValueChange={setAssignedTo}>
                  <SelectTrigger className="text-xs">
                    <SelectValue placeholder="Select staff..." />
                  </SelectTrigger>
                  <SelectContent>
                    {users.map(u => (
                      <SelectItem key={u.id} value={u.id}>
                        {u.name} ({u.role})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>

              <Field label="Last Reviewed On">
                <Input
                  type="date"
                  value={lastReviewedOn}
                  onChange={e => setLastReviewedOn(e.target.value)}
                  className="text-xs font-mono"
                />
              </Field>

              <Field label="Auto Review Period">
                <Select
                  value={String(autoReviewPeriodMonths)}
                  onValueChange={v => setAutoReviewPeriodMonths(Number(v))}
                >
                  <SelectTrigger className="text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">1 Month (Monthly)</SelectItem>
                    <SelectItem value="2">2 Months (Bi-monthly)</SelectItem>
                    <SelectItem value="3">3 Months (Quarterly)</SelectItem>
                    <SelectItem value="6">6 Months (Half-yearly)</SelectItem>
                    <SelectItem value="12">12 Months (Yearly)</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
            </div>

            <DialogFooter className="mt-4">
              <Button type="button" variant="outline" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving} className="bg-indigo-600 hover:bg-indigo-700">
                {saving ? 'Creating...' : 'Create & Enable in Matrix'}
              </Button>
            </DialogFooter>
          </form>
        ) : (
          <form onSubmit={handleAddExisting} className="space-y-3.5 mt-3">
            <Field label="Select Existing Client from PMS *">
              <Select value={selectedExistingId} onValueChange={(val) => {
                setSelectedExistingId(val);
                const cl = existingClients.find(x => x.id === val);
                if (cl) {
                  setApplicableCompliances(cl.applicableCompliances || []);
                  setAssignedTo(cl.complianceAssignedTo || cl.assignedTo || '');
                  setLastReviewedOn(cl.lastReviewedOn || todayStr);
                  setAutoReviewPeriodMonths(cl.autoReviewPeriodMonths || 3);
                }
              }}>
                <SelectTrigger className="text-xs">
                  <SelectValue placeholder="Search or select PMS client..." />
                </SelectTrigger>
                <SelectContent className="max-h-60">
                  {existingClients.map(c => {
                    const isAlreadyIn = c.complianceEnabled || (Array.isArray(c.applicableCompliances) && c.applicableCompliances.length > 0);
                    return (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name} {c.company ? `(${c.company})` : ''} {isAlreadyIn ? '✓ [Active in Compliances]' : ''}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </Field>

            {/* Compliance applicability selection */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <Label className="text-xs font-semibold text-slate-700 block">
                  Applicable Compliances * (Tick compliances to enable for this client):
                </Label>
                <span className="text-[11px] text-indigo-600 font-medium">
                  {applicableCompliances.length} ticked
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 border rounded-md p-2.5 bg-slate-50 max-h-36 overflow-y-auto">
                {compliances.map(comp => (
                  <label
                    key={comp.id}
                    className="flex items-center gap-2 text-xs font-medium cursor-pointer p-1 rounded hover:bg-white"
                  >
                    <Checkbox
                      checked={applicableCompliances.includes(comp.id)}
                      onCheckedChange={() => toggleComp(comp.id)}
                    />
                    <span>{comp.name}</span>
                  </label>
                ))}
              </div>
              <p className="text-[11px] text-slate-500 mt-1">
                Clients must have at least one compliance ticked to appear as a row in the Compliances tab.
              </p>
            </div>

            {/* Assignment & Review Settings */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Field label="Assigned Staff">
                <Select value={assignedTo} onValueChange={setAssignedTo}>
                  <SelectTrigger className="text-xs">
                    <SelectValue placeholder="Select staff..." />
                  </SelectTrigger>
                  <SelectContent>
                    {users.map(u => (
                      <SelectItem key={u.id} value={u.id}>
                        {u.name} ({u.role})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>

              <Field label="Last Reviewed On">
                <Input
                  type="date"
                  value={lastReviewedOn}
                  onChange={e => setLastReviewedOn(e.target.value)}
                  className="text-xs font-mono"
                />
              </Field>

              <Field label="Auto Review Period">
                <Select
                  value={String(autoReviewPeriodMonths)}
                  onValueChange={v => setAutoReviewPeriodMonths(Number(v))}
                >
                  <SelectTrigger className="text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">1 Month (Monthly)</SelectItem>
                    <SelectItem value="2">2 Months (Bi-monthly)</SelectItem>
                    <SelectItem value="3">3 Months (Quarterly)</SelectItem>
                    <SelectItem value="6">6 Months (Half-yearly)</SelectItem>
                    <SelectItem value="12">12 Months (Yearly)</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
            </div>

            <DialogFooter className="mt-4">
              <Button type="button" variant="outline" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving || !selectedExistingId} className="bg-indigo-600 hover:bg-indigo-700">
                {saving ? 'Enabling...' : 'Enable Client & Add to Matrix'}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

function ClientImportDialog({ onClose, onImported }) {
  const { call } = useApi();
  const [step, setStep] = useState('upload'); // upload | preview | result
  const [parsedRows, setParsedRows] = useState([]);
  const [fileName, setFileName] = useState('');
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState(null);
  const [parseError, setParseError] = useState('');

  async function downloadSample() {
    const XLSX = await import('xlsx');
    const sample = [
      {
        Name: 'Acme Industries Pvt Ltd',
        Company: 'Acme Industries',
        Phone: '9876543210',
        Email: 'finance@acme.com',
        Address: '123 Business Park, Mumbai - 400001',
        GSTIN: '27AABCA1234Z1Z5',
        PAN: 'AABCA1234Z',
        OpeningBalance: 50000,
        AsOn: '2026-04-01',
        Notes: 'Long-term retainer client',
      },
      {
        Name: 'Beta Trading Co',
        Company: '',
        Phone: '9123456780',
        Email: 'beta@example.com',
        Address: '',
        GSTIN: '',
        PAN: '',
        OpeningBalance: 0,
        AsOn: '2026-04-01',
        Notes: '',
      },
    ];
    const ws = XLSX.utils.json_to_sheet(sample, {
      header: ['Name', 'Company', 'Phone', 'Email', 'Address', 'GSTIN', 'PAN', 'OpeningBalance', 'AsOn', 'Notes'],
    });
    // Column widths
    ws['!cols'] = [
      { wch: 28 }, { wch: 22 }, { wch: 14 }, { wch: 24 }, { wch: 32 },
      { wch: 18 }, { wch: 14 }, { wch: 14 }, { wch: 12 }, { wch: 28 },
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Clients');

    // Add an Instructions sheet
    const instructions = [
      ['Field', 'Required', 'Description', 'Example'],
      ['Name', 'YES', 'Client name (individual or contact person). Duplicates are detected via Name+Phone.', 'Acme Industries Pvt Ltd'],
      ['Company', 'No', 'Company or business name', 'Acme Industries'],
      ['Phone', 'No', 'Mobile or contact number (10 digits)', '9876543210'],
      ['Email', 'No', 'Primary email', 'finance@acme.com'],
      ['Address', 'No', 'Billing / mailing address', '123 Business Park, Mumbai'],
      ['GSTIN', 'No', 'Goods & Services Tax Identification Number (15 chars). Duplicates are detected.', '27AABCA1234Z1Z5'],
      ['PAN', 'No', 'Permanent Account Number (10 chars)', 'AABCA1234Z'],
      ['OpeningBalance', 'No', 'Outstanding amount the client owes (in ₹). 0 if none.', '50000'],
      ['AsOn', 'No', 'Date for the opening balance. Accepts YYYY-MM-DD, DD/MM/YYYY, or Excel date.', '2026-04-01'],
      ['Notes', 'No', 'Any additional remarks', 'Long-term retainer'],
      [''],
      ['Tips:', '', '', ''],
      ['1. Keep header row exactly as in the Clients sheet.', '', '', ''],
      ['2. The Name column cannot be empty.', '', '', ''],
      ['3. Rows with duplicate Name+Phone or duplicate GSTIN are skipped by default.', '', '', ''],
      ['4. Dates are auto-normalized but YYYY-MM-DD is recommended.', '', '', ''],
    ];
    const wsI = XLSX.utils.aoa_to_sheet(instructions);
    wsI['!cols'] = [{ wch: 18 }, { wch: 10 }, { wch: 55 }, { wch: 22 }];
    XLSX.utils.book_append_sheet(wb, wsI, 'Instructions');

    XLSX.writeFile(wb, 'client_import_template.xlsx');
    toast.success('Sample template downloaded');
  }

  async function handleFile(e) {
    setParseError('');
    setParsedRows([]);
    const f = e.target.files?.[0];
    if (!f) return;
    setFileName(f.name);
    try {
      const XLSX = await import('xlsx');
      const buf = await f.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      // Use first sheet
      const sheetName = wb.SheetNames[0];
      const ws = wb.Sheets[sheetName];
      const rows = XLSX.utils.sheet_to_json(ws, { defval: '' });
      if (!rows.length) {
        setParseError('No rows found in the first sheet.');
        return;
      }
      // Validate at least one of the expected columns exists
      const firstRow = rows[0];
      const keys = Object.keys(firstRow).map(k => k.toLowerCase());
      if (!keys.includes('name')) {
        setParseError('Could not find a "Name" column. Please use the sample template.');
        return;
      }
      setParsedRows(rows);
      setStep('preview');
    } catch (err) {
      setParseError('Failed to read file: ' + (err.message || ''));
    }
  }

  async function doImport() {
    setImporting(true);
    try {
      const res = await call('clients/bulk-import', {
        method: 'POST',
        body: { rows: parsedRows, skipDuplicates },
      });
      setResult(res);
      setStep('result');
      toast.success(`Imported ${res.inserted} of ${res.total} clients`);
    } catch (e) {
      toast.error('Import failed: ' + (e.message || ''));
    } finally {
      setImporting(false);
    }
  }

  function reset() {
    setStep('upload');
    setParsedRows([]);
    setFileName('');
    setResult(null);
    setParseError('');
  }

  const validRows = parsedRows.filter(r => String(r.Name || r.name || '').trim());
  const invalidCount = parsedRows.length - validRows.length;

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Upload className="w-5 h-5 text-indigo-600" /> Import Clients from Excel
          </DialogTitle>
          <DialogDescription>
            Bulk-add clients by uploading an Excel (.xlsx) or CSV file. Download the sample template to get started.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-1">
          {step === 'upload' && (
            <div className="space-y-4">
              <div className="rounded-lg border bg-indigo-50 border-indigo-200 p-4">
                <div className="flex items-start gap-3">
                  <FileSpreadsheet className="w-5 h-5 text-indigo-600 mt-0.5" />
                  <div className="flex-1">
                    <div className="font-medium text-indigo-900">Step 1 — Download the sample template</div>
                    <div className="text-sm text-indigo-700 mt-1">
                      The template has a <b>Clients</b> sheet with column headers and example rows, plus an <b>Instructions</b> sheet explaining every field.
                    </div>
                    <Button size="sm" variant="outline" className="mt-3 bg-white" onClick={downloadSample}>
                      <FileDown className="w-4 h-4 mr-2" /> Download client_import_template.xlsx
                    </Button>
                  </div>
                </div>
              </div>

              <div className="rounded-lg border p-4">
                <div className="font-medium mb-2">Step 2 — Upload your filled file</div>
                <Input type="file" accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv" onChange={handleFile} />
                {fileName && !parseError && <div className="text-xs text-slate-500 mt-2">Selected: {fileName}</div>}
                {parseError && <div className="text-sm text-red-600 mt-2">{parseError}</div>}
              </div>

              <div className="rounded-lg bg-slate-50 border p-3 text-xs text-slate-600">
                <div className="font-medium text-slate-800 mb-1">Supported columns (header names are case-insensitive):</div>
                <div className="grid grid-cols-2 gap-x-4 gap-y-1">
                  <div>• <b>Name</b> <span className="text-red-600">(required)</span></div>
                  <div>• Company</div>
                  <div>• Phone</div>
                  <div>• Email</div>
                  <div>• Address</div>
                  <div>• GSTIN</div>
                  <div>• PAN</div>
                  <div>• OpeningBalance</div>
                  <div>• AsOn (date)</div>
                  <div>• Notes</div>
                </div>
              </div>
            </div>
          )}

          {step === 'preview' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <div className="font-medium">Preview — {parsedRows.length} rows parsed</div>
                  <div className="text-xs text-slate-500">
                    {validRows.length} valid • {invalidCount > 0 && <span className="text-amber-600">{invalidCount} missing Name (will be skipped)</span>}
                  </div>
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <Switch checked={skipDuplicates} onCheckedChange={setSkipDuplicates} />
                  <span>Skip duplicates (Name+Phone or GSTIN)</span>
                </label>
              </div>

              <div className="overflow-x-auto border rounded-md max-h-72 overflow-y-auto">
                <Table>
                  <TableHeader className="bg-slate-50 sticky top-0">
                    <TableRow>
                      <TableHead className="w-10">#</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>Company</TableHead>
                      <TableHead>Phone</TableHead>
                      <TableHead>GSTIN</TableHead>
                      <TableHead className="text-right">Opening</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {parsedRows.slice(0, 200).map((r, i) => {
                      const name = String(r.Name || r.name || '').trim();
                      const ok = !!name;
                      return (
                        <TableRow key={i} className={ok ? '' : 'bg-red-50'}>
                          <TableCell className="text-xs text-slate-500">{i + 1}</TableCell>
                          <TableCell className="font-medium">{name || <em className="text-red-600">— missing —</em>}</TableCell>
                          <TableCell className="text-sm">{r.Company || r.company || ''}</TableCell>
                          <TableCell className="text-sm">{r.Phone || r.phone || ''}</TableCell>
                          <TableCell className="text-xs font-mono">{r.GSTIN || r.gstin || ''}</TableCell>
                          <TableCell className="text-right text-sm">{Number(r.OpeningBalance || r.openingBalance || 0).toLocaleString('en-IN')}</TableCell>
                          <TableCell>{ok ? <Badge variant="outline" className="text-emerald-700 border-emerald-300">Ready</Badge> : <Badge variant="outline" className="text-red-700 border-red-300">Skip</Badge>}</TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
              {parsedRows.length > 200 && <div className="text-xs text-slate-500">Showing first 200 of {parsedRows.length} rows.</div>}
            </div>
          )}

          {step === 'result' && result && (
            <div className="space-y-4">
              <div className="grid grid-cols-4 gap-3">
                <div className="border rounded-md p-3 text-center">
                  <div className="text-2xl font-bold">{result.total}</div>
                  <div className="text-xs text-slate-500">Total Rows</div>
                </div>
                <div className="border rounded-md p-3 text-center bg-emerald-50 border-emerald-200">
                  <div className="text-2xl font-bold text-emerald-700">{result.inserted}</div>
                  <div className="text-xs text-emerald-700">Imported</div>
                </div>
                <div className="border rounded-md p-3 text-center bg-amber-50 border-amber-200">
                  <div className="text-2xl font-bold text-amber-700">{result.skipped}</div>
                  <div className="text-xs text-amber-700">Skipped</div>
                </div>
                <div className="border rounded-md p-3 text-center bg-red-50 border-red-200">
                  <div className="text-2xl font-bold text-red-700">{result.errors}</div>
                  <div className="text-xs text-red-700">Errors</div>
                </div>
              </div>

              {result.details?.skipped?.length > 0 && (
                <div>
                  <div className="font-medium text-sm mb-1">Skipped rows</div>
                  <div className="max-h-32 overflow-y-auto text-xs bg-amber-50 border border-amber-200 rounded-md p-2 font-mono">
                    {result.details.skipped.map((s, i) => (
                      <div key={i}>Row {s.row}: {s.name} — {s.reason}</div>
                    ))}
                  </div>
                </div>
              )}
              {result.details?.errors?.length > 0 && (
                <div>
                  <div className="font-medium text-sm mb-1">Errors</div>
                  <div className="max-h-32 overflow-y-auto text-xs bg-red-50 border border-red-200 rounded-md p-2 font-mono">
                    {result.details.errors.map((s, i) => (
                      <div key={i}>Row {s.row}: {s.name || ''} — {s.reason}</div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <DialogFooter className="border-t pt-3 mt-2">
          {step === 'upload' && (
            <Button variant="outline" onClick={onClose}>Cancel</Button>
          )}
          {step === 'preview' && (
            <>
              <Button variant="outline" onClick={reset} disabled={importing}>Back</Button>
              <Button onClick={doImport} disabled={importing || !validRows.length}>
                {importing ? 'Importing...' : `Import ${validRows.length} client${validRows.length === 1 ? '' : 's'}`}
              </Button>
            </>
          )}
          {step === 'result' && (
            <>
              <Button variant="outline" onClick={reset}>Import Another File</Button>
              <Button onClick={onImported}>Done</Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function BackupView({ user }) {
  const { call } = useApi();
  const [exporting, setExporting] = useState(false);
  const [includeLogs, setIncludeLogs] = useState(true);
  const [includePasswords, setIncludePasswords] = useState(false);

  const [importFile, setImportFile] = useState(null);
  const [importPayload, setImportPayload] = useState(null);
  const [importMode, setImportMode] = useState('merge'); // 'merge' | 'replace'
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [importing, setImporting] = useState(false);
  const [lastResult, setLastResult] = useState(null);
  const [parseError, setParseError] = useState('');

  // Clear data states
  const [clearDate, setClearDate] = useState('');
  const [clearCategories, setClearCategories] = useState({
    tasks: true,
    leads: true,
    invoices_payments: true,
    quotations: true,
    activity_logs: false,
    compliances: false,
  });
  const [clearConfirmText, setClearConfirmText] = useState('');
  const [clearDialogOpen, setClearDialogOpen] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [clearResult, setClearResult] = useState(null);

  async function handleClearOldData() {
    const selectedCats = Object.keys(clearCategories).filter(k => clearCategories[k]);
    if (!clearDate) {
      toast.error('Please select an as-on date');
      return;
    }
    if (selectedCats.length === 0) {
      toast.error('Please select at least one category to clear');
      return;
    }
    if (clearConfirmText.trim().toUpperCase() !== 'CLEAR') {
      toast.error('Please type CLEAR to confirm');
      return;
    }

    setClearing(true);
    try {
      const res = await call('backup/clear-old-data', {
        method: 'POST',
        body: { asOnDate: clearDate, categories: selectedCats },
      });
      setClearResult(res.summary);
      toast.success('Old data cleared successfully!');
      setClearDialogOpen(false);
      setClearConfirmText('');
    } catch (e) {
      toast.error('Failed to clear old data: ' + (e.message || ''));
    } finally {
      setClearing(false);
    }
  }

  if (user.role !== 'admin') {
    return (
      <Card>
        <CardContent className="p-8 text-center text-slate-500">
          <ShieldCheck className="w-12 h-12 mx-auto mb-3 text-slate-400" />
          <div className="font-medium">Admin access required</div>
          <div className="text-sm">Only administrators can manage backups.</div>
        </CardContent>
      </Card>
    );
  }

  async function handleExport() {
    setExporting(true);
    try {
      const token = localStorage.getItem('ca_token');
      const qs = new URLSearchParams({
        includeLogs: String(includeLogs),
        includePasswords: String(includePasswords),
      }).toString();
      const res = await fetch(`/api/backup/export?${qs}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const e = await res.json().catch(() => ({}));
        throw new Error(e.error || `HTTP ${res.status}`);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const cd = res.headers.get('content-disposition') || '';
      const m = cd.match(/filename="?([^"]+)"?/);
      a.download = m ? m[1] : `ca-backup-${Date.now()}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success('Backup downloaded');
    } catch (e) {
      toast.error('Export failed: ' + (e.message || ''));
    } finally {
      setExporting(false);
    }
  }

  function handleFile(e) {
    setParseError('');
    setImportPayload(null);
    const f = e.target.files?.[0];
    if (!f) { setImportFile(null); return; }
    setImportFile(f);
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(ev.target.result);
        if (!parsed || !parsed.data) {
          setParseError('Invalid backup file: missing "data" section');
          return;
        }
        setImportPayload(parsed);
      } catch (err) {
        setParseError('Could not parse JSON: ' + err.message);
      }
    };
    reader.readAsText(f);
  }

  async function doImport() {
    if (!importPayload) return;
    setImporting(true);
    try {
      const res = await call('backup/import', {
        method: 'POST',
        body: { mode: importMode, payload: importPayload },
      });
      setLastResult(res);
      toast.success(`Import complete (${importMode})`);
      setConfirmOpen(false);
      setImportFile(null);
      setImportPayload(null);
    } catch (e) {
      toast.error('Import failed: ' + (e.message || ''));
    } finally {
      setImporting(false);
    }
  }

  const counts = importPayload?.meta?.counts || {};
  const collectionsInBackup = importPayload ? Object.keys(importPayload.data || {}) : [];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold flex items-center gap-2">
          <Database className="w-6 h-6 text-indigo-600" /> Backup & Restore
        </h2>
        <p className="text-sm text-slate-500 mt-1">
          Export your entire database to a single JSON file, then import it on a new instance to migrate seamlessly.
        </p>
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
        {/* EXPORT CARD */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <DownloadCloud className="w-5 h-5 text-emerald-600" /> Export Full Backup
            </CardTitle>
            <CardDescription>
              Downloads a JSON file containing users, leads, tasks, clients, invoices, payments, quotations, compliances, branding & activity logs.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <label className="flex items-center justify-between text-sm">
              <div>
                <div className="font-medium">Include activity logs</div>
                <div className="text-xs text-slate-500">Audit trail entries</div>
              </div>
              <Switch checked={includeLogs} onCheckedChange={setIncludeLogs} />
            </label>
            <label className="flex items-center justify-between text-sm">
              <div>
                <div className="font-medium">Include password hashes</div>
                <div className="text-xs text-slate-500">Off by default. Turn it on only to carry logins to another instance; restored users otherwise reset their password.</div>
              </div>
              <Switch checked={includePasswords} onCheckedChange={setIncludePasswords} />
            </label>
            <Button onClick={handleExport} disabled={exporting} className="w-full bg-emerald-600 hover:bg-emerald-700">
              <DownloadCloud className="w-4 h-4 mr-2" />
              {exporting ? 'Preparing backup...' : 'Download Backup (.json)'}
            </Button>
            <div className="text-xs text-slate-500 bg-slate-50 p-3 rounded-md border">
              💡 Store this file securely. It contains client data, and password hashes if you turned them on.
            </div>
          </CardContent>
        </Card>

        {/* IMPORT CARD */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UploadCloud className="w-5 h-5 text-indigo-600" /> Import / Restore
            </CardTitle>
            <CardDescription>
              Upload a previously exported backup file to restore data into this instance.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label className="text-sm">Backup file (.json)</Label>
              <Input type="file" accept="application/json,.json" onChange={handleFile} className="mt-1" />
              {parseError && <div className="text-xs text-red-600 mt-1">{parseError}</div>}
            </div>

            {importPayload && (
              <div className="border rounded-md p-3 bg-slate-50 text-sm space-y-2">
                <div className="font-medium text-slate-800">Backup preview</div>
                <div className="text-xs text-slate-600 grid grid-cols-2 gap-1">
                  <div>App: <span className="font-mono">{importPayload.meta?.appName || '—'}</span></div>
                  <div>Schema: <span className="font-mono">v{importPayload.meta?.schemaVersion ?? '?'}</span></div>
                  <div className="col-span-2">Exported: <span className="font-mono">{importPayload.meta?.exportedAt || '—'}</span></div>
                  <div className="col-span-2">By: <span className="font-mono">{importPayload.meta?.exportedBy?.email || '—'}</span></div>
                </div>
                <Separator />
                <div className="grid grid-cols-2 gap-1 text-xs">
                  {collectionsInBackup.map(name => (
                    <div key={name} className="flex justify-between">
                      <span className="text-slate-600 capitalize">{name.replace('_', ' ')}</span>
                      <span className="font-mono text-slate-800">{(importPayload.data[name] || []).length}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div>
              <Label className="text-sm">Restore mode</Label>
              <Select value={importMode} onValueChange={setImportMode}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="merge">Merge — keep existing, upsert by ID (safer)</SelectItem>
                  <SelectItem value="replace">Replace — wipe each collection, then insert (full restore)</SelectItem>
                </SelectContent>
              </Select>
              <div className="text-xs text-slate-500 mt-1">
                {importMode === 'replace'
                  ? '⚠️ Replace will DELETE all existing data in the imported collections before inserting. Your current admin account is preserved.'
                  : 'Merge will keep all existing data and overwrite records that share the same ID.'}
              </div>
            </div>

            <Button
              onClick={() => setConfirmOpen(true)}
              disabled={!importPayload || importing}
              className={`w-full ${importMode === 'replace' ? 'bg-red-600 hover:bg-red-700' : 'bg-indigo-600 hover:bg-indigo-700'}`}
            >
              <UploadCloud className="w-4 h-4 mr-2" />
              {importMode === 'replace' ? 'Restore (Replace All)' : 'Restore (Merge)'}
            </Button>
          </CardContent>
        </Card>

        {/* CLEAR OLD DATA CARD */}
        <Card className="border-red-200">
          <CardHeader className="bg-red-50/50">
            <CardTitle className="flex items-center gap-2 text-red-700">
              <Trash2 className="w-5 h-5 text-red-600" /> Clear Old Data
            </CardTitle>
            <CardDescription className="text-slate-500">
              Permanently delete historic/completed transactions and logs on or before a selected date.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 pt-4">
            <div>
              <Label className="text-sm font-semibold">As On Date (inclusive)</Label>
              <Input
                type="date"
                value={clearDate}
                onChange={e => setClearDate(e.target.value)}
                className="mt-1 border-red-200 focus-visible:ring-red-500"
              />
              <p className="text-[10px] text-slate-500 mt-1">All records matching the categories on or before this date will be deleted.</p>
            </div>

            <Separator className="my-1" />

            <div className="space-y-2">
              <Label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Select Categories to Clear</Label>
              <div className="space-y-2 max-h-[180px] overflow-y-auto pr-1">
                <label className="flex items-center justify-between text-sm py-1 border-b border-slate-100 last:border-0 cursor-pointer">
                  <div>
                    <div className="font-medium text-slate-700">Tasks</div>
                    <div className="text-[11px] text-slate-400">Tasks created or due on/before date</div>
                  </div>
                  <Switch
                    checked={clearCategories.tasks}
                    onCheckedChange={v => setClearCategories({ ...clearCategories, tasks: v })}
                  />
                </label>
                <label className="flex items-center justify-between text-sm py-1 border-b border-slate-100 last:border-0 cursor-pointer">
                  <div>
                    <div className="font-medium text-slate-700">Leads</div>
                    <div className="text-[11px] text-slate-400">Leads created or followed up on/before date</div>
                  </div>
                  <Switch
                    checked={clearCategories.leads}
                    onCheckedChange={v => setClearCategories({ ...clearCategories, leads: v })}
                  />
                </label>
                <label className="flex items-center justify-between text-sm py-1 border-b border-slate-100 last:border-0 cursor-pointer">
                  <div>
                    <div className="font-medium text-slate-700">Invoices & Payments</div>
                    <div className="text-[11px] text-slate-400">Invoices and payments up to date</div>
                  </div>
                  <Switch
                    checked={clearCategories.invoices_payments}
                    onCheckedChange={v => setClearCategories({ ...clearCategories, invoices_payments: v })}
                  />
                </label>
                <label className="flex items-center justify-between text-sm py-1 border-b border-slate-100 last:border-0 cursor-pointer">
                  <div>
                    <div className="font-medium text-slate-700">Quotations</div>
                    <div className="text-[11px] text-slate-400">Quotations created on/before date</div>
                  </div>
                  <Switch
                    checked={clearCategories.quotations}
                    onCheckedChange={v => setClearCategories({ ...clearCategories, quotations: v })}
                  />
                </label>
                <label className="flex items-center justify-between text-sm py-1 border-b border-slate-100 last:border-0 cursor-pointer">
                  <div>
                    <div className="font-medium text-slate-700">Compliances</div>
                    <div className="text-[11px] text-slate-400">Compliance checklist templates</div>
                  </div>
                  <Switch
                    checked={clearCategories.compliances}
                    onCheckedChange={v => setClearCategories({ ...clearCategories, compliances: v })}
                  />
                </label>
                <label className="flex items-center justify-between text-sm py-1 last:border-0 cursor-pointer">
                  <div>
                    <div className="font-medium text-slate-700">Activity Logs</div>
                    <div className="text-[11px] text-slate-400">System audit trail history</div>
                  </div>
                  <Switch
                    checked={clearCategories.activity_logs}
                    onCheckedChange={v => setClearCategories({ ...clearCategories, activity_logs: v })}
                  />
                </label>
              </div>
            </div>

            <Button
              variant="destructive"
              disabled={!clearDate || !Object.values(clearCategories).some(Boolean)}
              onClick={() => {
                setClearConfirmText('');
                setClearDialogOpen(true);
              }}
              className="w-full bg-red-600 hover:bg-red-700"
            >
              <Trash2 className="w-4 h-4 mr-2" />
              Clear Selected Data
            </Button>
          </CardContent>
        </Card>
      </div>

      {clearResult && (
        <Card className="border-emerald-200 bg-emerald-50/30">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2 text-emerald-800">
              <CheckCircle2 className="w-5 h-5 text-emerald-600" /> Data Cleared Successfully
            </CardTitle>
            <CardDescription className="text-emerald-700">
              The following old records up to <b>{clearDate}</b> have been permanently deleted:
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
              {Object.entries(clearResult).map(([name, count]) => (
                <div key={name} className="bg-white border rounded-md p-3 text-center shadow-sm">
                  <div className="text-xs text-slate-500 capitalize">{name.replace('_', ' ')}</div>
                  <div className="text-xl font-bold text-slate-800 font-mono mt-1">{count}</div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {lastResult && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-600" /> Last Import Result
            </CardTitle>
            <CardDescription>Mode: <Badge variant="outline">{lastResult.mode}</Badge></CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Collection</TableHead>
                    <TableHead className="text-right">In Backup</TableHead>
                    <TableHead className="text-right">Inserted</TableHead>
                    <TableHead className="text-right">Updated</TableHead>
                    <TableHead className="text-right">Skipped</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {Object.entries(lastResult.summary || {}).map(([name, s]) => (
                    <TableRow key={name}>
                      <TableCell className="capitalize font-medium">{name.replace('_', ' ')}</TableCell>
                      <TableCell className="text-right font-mono">{s.total}</TableCell>
                      <TableCell className="text-right font-mono text-emerald-700">{s.inserted}</TableCell>
                      <TableCell className="text-right font-mono text-indigo-700">{s.updated}</TableCell>
                      <TableCell className="text-right font-mono text-slate-500">{s.skipped}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <div className="text-xs text-slate-500 mt-3">
              💡 Refresh the page or log out and back in to see all restored data correctly.
            </div>
          </CardContent>
        </Card>
      )}

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-500" /> Confirm Restore
            </DialogTitle>
            <DialogDescription>
              You are about to <b>{importMode === 'replace' ? 'REPLACE ALL DATA' : 'MERGE'}</b> using the uploaded backup.
              {importMode === 'replace' && ' Existing records will be deleted and replaced.'}
              {' '}This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="text-sm bg-slate-50 border rounded-md p-3 max-h-48 overflow-y-auto">
            <div className="font-medium mb-2">Counts to be restored:</div>
            {collectionsInBackup.map(name => (
              <div key={name} className="flex justify-between text-xs">
                <span className="capitalize">{name.replace('_', ' ')}</span>
                <span className="font-mono">{(importPayload?.data?.[name] || []).length}</span>
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmOpen(false)} disabled={importing}>Cancel</Button>
            <Button
              onClick={doImport}
              disabled={importing}
              className={importMode === 'replace' ? 'bg-red-600 hover:bg-red-700' : 'bg-indigo-600 hover:bg-indigo-700'}
            >
              {importing ? 'Restoring...' : (importMode === 'replace' ? 'Yes, Replace All' : 'Yes, Merge Data')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={clearDialogOpen} onOpenChange={setClearDialogOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600">
              <AlertTriangle className="w-5 h-5 text-red-500" /> Confirm Deletion
            </DialogTitle>
            <DialogDescription className="space-y-2 text-slate-500">
              <span>
                You are about to <b>PERMANENTLY DELETE</b> old records on or before <b>{clearDate}</b>.
              </span>
              <p className="text-red-700 font-semibold bg-red-50 p-2 rounded border border-red-100 text-xs">
                ⚠️ This operation is destructive and cannot be undone. Please ensure you have exported a full backup.
              </p>
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2 text-sm">
            <div>
              <span className="font-semibold text-slate-700">Categories to clear:</span>
              <ul className="list-disc pl-5 text-xs text-slate-600 mt-1 space-y-0.5">
                {Object.keys(clearCategories).filter(k => clearCategories[k]).map(k => (
                  <li key={k} className="capitalize">{k.replace('_', ' & ')}</li>
                ))}
              </ul>
            </div>
            
            <Separator />
            
            <div className="space-y-2">
              <Label className="text-xs font-bold text-slate-700">
                Type <span className="font-mono bg-red-100 text-red-800 px-1.5 py-0.5 rounded">CLEAR</span> to confirm:
              </Label>
              <Input
                value={clearConfirmText}
                onChange={e => setClearConfirmText(e.target.value)}
                placeholder="CLEAR"
                className="font-mono text-center tracking-widest uppercase border-red-300 focus-visible:ring-red-500"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setClearDialogOpen(false)} disabled={clearing}>Cancel</Button>
            <Button
              variant="destructive"
              onClick={handleClearOldData}
              disabled={clearing || clearConfirmText.trim().toUpperCase() !== 'CLEAR'}
              className="bg-red-600 hover:bg-red-700"
            >
              {clearing ? 'Clearing Data...' : 'Permanently Delete'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// =================== ORGANISATIONS ===================
const ORG_ACCENTS = [
  { bar: 'from-indigo-500 via-violet-500 to-fuchsia-500', chip: 'from-indigo-500 to-violet-500', glow: 'shadow-indigo-500/25' },
  { bar: 'from-sky-500 via-cyan-500 to-teal-400', chip: 'from-sky-500 to-cyan-500', glow: 'shadow-sky-500/25' },
  { bar: 'from-amber-500 via-orange-500 to-rose-500', chip: 'from-amber-500 to-orange-500', glow: 'shadow-amber-500/25' },
  { bar: 'from-emerald-500 via-teal-500 to-cyan-500', chip: 'from-emerald-500 to-teal-500', glow: 'shadow-emerald-500/25' },
  { bar: 'from-rose-500 via-pink-500 to-purple-500', chip: 'from-rose-500 to-pink-500', glow: 'shadow-rose-500/25' },
];

function orgAccent(seed) {
  const s = String(seed || 'org');
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 9973;
  return ORG_ACCENTS[h % ORG_ACCENTS.length];
}

function orgInitials(name) {
  const parts = String(name || '?').trim().split(/\s+/).slice(0, 2);
  return parts.map(p => p[0] ? p[0].toUpperCase() : '').join('') || '?';
}

function OrgAvatar({ name, id, size = 'md' }) {
  const accent = orgAccent(id || name);
  const dims = size === 'sm' ? 'w-8 h-8 text-[11px]' : 'w-11 h-11 text-sm';
  return (
    <div className={`${dims} shrink-0 rounded-xl bg-gradient-to-br ${accent.chip} text-white font-bold flex items-center justify-center shadow-md ${accent.glow}`}>
      {orgInitials(name)}
    </div>
  );
}

function OrgStatCell({ icon: Icon, label, value }) {
  return (
    <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 px-2.5 py-2">
      <div className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500">
        <Icon className="w-3 h-3" /> {label}
      </div>
      <div className="mt-0.5 text-base font-bold text-slate-800 dark:text-slate-100">{value ?? 0}</div>
    </div>
  );
}

function OrganisationsView({ user, setView, onSwitchOrg }) {
  const { call } = useApi();
  const [orgs, setOrgs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);
  const [renameTarget, setRenameTarget] = useState(null);
  const [renameValue, setRenameValue] = useState('');
  const [renaming, setRenaming] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [switching, setSwitching] = useState(null);

  const isAdmin = user.role === 'admin';

  async function load() {
    setLoading(true);
    try {
      const path = isAdmin ? 'organisations?all=true&withStats=true' : 'organisations?withStats=true';
      const data = await call(path);
      setOrgs(data.organisations || []);
    } catch (e) {
      toast.error(e.message || 'Could not load organisations');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, [user.activeOrgId]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return orgs;
    return orgs.filter(o => (o.name || '').toLowerCase().includes(q));
  }, [orgs, query]);

  const totals = useMemo(() => orgs.reduce((acc, o) => {
    acc.clients += (o.stats && o.stats.clients) || 0;
    acc.invoices += (o.stats && o.stats.invoices) || 0;
    acc.members += (o.stats && o.stats.members) || 0;
    return acc;
  }, { clients: 0, invoices: 0, members: 0 }), [orgs]);

  async function handleCreate(e) {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return;
    setCreating(true);
    try {
      const data = await call('organisations', { method: 'POST', body: { name } });
      if (data.ok) {
        toast.success(`"${name}" is ready`);
        setNewName('');
        setCreateOpen(false);
        if (data.organisation && data.organisation.id && onSwitchOrg) {
          await onSwitchOrg(data.organisation.id);
        } else {
          load();
        }
      }
    } catch (e) {
      toast.error(e.message || 'Could not create the organisation');
    } finally {
      setCreating(false);
    }
  }

  async function handleRename(e) {
    e.preventDefault();
    const name = renameValue.trim();
    if (!name || !renameTarget) return;
    setRenaming(true);
    try {
      await call(`organisations/${renameTarget.id}`, { method: 'PUT', body: { name } });
      toast.success('Organisation renamed');
      setRenameTarget(null);
      setRenameValue('');
      load();
    } catch (e) {
      toast.error(e.message || 'Could not rename the organisation');
    } finally {
      setRenaming(false);
    }
  }

  async function handleSwitch(org) {
    if (org.id === user.activeOrgId || !onSwitchOrg) return;
    setSwitching(org.id);
    try {
      await onSwitchOrg(org.id, { keepView: true, silent: true });
      await load();
    } finally {
      setSwitching(null);
    }
  }

  return (
    <div className="space-y-5">
      {/* Hero */}
      <div className="animate-fade-up relative overflow-hidden rounded-2xl border border-indigo-200/60 dark:border-indigo-900/60 bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 p-5 sm:p-6 text-white shadow-xl shadow-indigo-500/20">
        <div className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-white/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 left-8 h-64 w-64 rounded-full bg-fuchsia-300/25 blur-3xl" />
        <div className="relative flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-white/75">
              <Building2 className="h-3.5 w-3.5" /> Organisations
            </div>
            <h1 className="mt-1.5 text-2xl sm:text-[26px] font-bold tracking-tight">Every organisation in one place</h1>
            <p className="mt-1.5 max-w-xl text-sm text-white/80">
              Switch between organisations, rename them, or remove one together with the users and records that live only inside it.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 backdrop-blur-sm">
              <div className="text-[10px] uppercase tracking-wider text-white/70">Organisations</div>
              <div className="text-lg font-bold leading-tight">{orgs.length}</div>
            </div>
            <div className="rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 backdrop-blur-sm">
              <div className="text-[10px] uppercase tracking-wider text-white/70">Clients</div>
              <div className="text-lg font-bold leading-tight">{totals.clients}</div>
            </div>
            <div className="rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 backdrop-blur-sm">
              <div className="text-[10px] uppercase tracking-wider text-white/70">Members</div>
              <div className="text-lg font-bold leading-tight">{totals.members}</div>
            </div>
            <Button onClick={() => setCreateOpen(true)} className="bg-white text-indigo-700 hover:bg-white/90 shadow-md">
              <Plus className="w-4 h-4 mr-1.5" /> New organisation
            </Button>
          </div>
        </div>
      </div>

      {/* Filter bar */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search organisations..."
            className="pl-9 bg-white dark:bg-slate-900"
          />
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {filtered.length} of {orgs.length} shown
          </span>
          <Button variant="outline" size="sm" onClick={load} disabled={loading}>
            <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </Button>
        </div>
      </div>

      {loading && orgs.length === 0 ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map(i => (
            <div key={i} className="h-44 animate-pulse rounded-2xl border border-slate-200/70 bg-slate-100/70 dark:border-slate-800 dark:bg-slate-800/40" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center gap-2 py-14 text-center">
            <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 flex items-center justify-center">
              <Building className="w-6 h-6 text-indigo-500" />
            </div>
            <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">
              {orgs.length === 0 ? 'No organisations yet' : 'Nothing matches that search'}
            </div>
            <div className="max-w-sm text-xs text-slate-500 dark:text-slate-400">
              {orgs.length === 0
                ? 'Create your first organisation to keep a separate set of clients, invoices and staff.'
                : 'Try a different name, or clear the search to see every organisation.'}
            </div>
            {orgs.length === 0 && (
              <Button size="sm" className="mt-2" onClick={() => setCreateOpen(true)}>
                <Plus className="w-4 h-4 mr-1.5" /> New organisation
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((org, i) => {
            const accent = orgAccent(org.id || org.name);
            const active = org.id === user.activeOrgId;
            const onlyOrg = orgs.length === 1;
            return (
              <div
                key={org.id}
                className={`animate-fade-up group relative overflow-hidden rounded-2xl border bg-white p-4 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-xl dark:bg-slate-900 ${active ? 'border-indigo-300 ring-1 ring-indigo-200 dark:border-indigo-800 dark:ring-indigo-900' : 'border-slate-200/80 dark:border-slate-800'}`}
                style={{ animationDelay: `${Math.min(i, 8) * 45}ms` }}
              >
                <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${accent.bar}`} />
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-3">
                    <OrgAvatar name={org.name} id={org.id} />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100" title={org.name}>{org.name}</div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          {org.role || 'member'}
                        </span>
                        {active && (
                          <span className="flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" /> Active
                          </span>
                        )}
                        {org.isMember === false && (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:bg-amber-950/50 dark:text-amber-300">
                            Not a member
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center">
                    {org.canDelete && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                        title="Rename organisation"
                        onClick={() => { setRenameTarget(org); setRenameValue(org.name || ''); }}
                      >
                        <Edit className="w-4 h-4" />
                      </Button>
                    )}
                    {org.canDelete && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-red-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                        title={onlyOrg ? 'You need another organisation before deleting this one' : 'Delete organisation'}
                        disabled={onlyOrg}
                        onClick={() => setDeleteTarget(org)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    )}
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <OrgStatCell icon={Building2} label="Clients" value={org.stats ? org.stats.clients : 0} />
                  <OrgStatCell icon={Receipt} label="Invoices" value={org.stats ? org.stats.invoices : 0} />
                  <OrgStatCell icon={ListChecks} label="Tasks" value={org.stats ? org.stats.tasks : 0} />
                  <OrgStatCell icon={Users} label="Members" value={org.stats ? org.stats.members : 0} />
                </div>

                <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <span className="text-[11px] text-slate-400 dark:text-slate-500">
                    {org.createdAt ? `Created ${new Date(org.createdAt).toLocaleDateString()}` : 'Created date not recorded'}
                  </span>
                  {org.isMember === false ? (
                    <span className="text-[11px] font-medium text-slate-400">Ask an admin for access</span>
                  ) : active ? (
                    <span className="flex items-center gap-1 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                      <CheckCheck className="w-3.5 h-3.5" /> You are here
                    </span>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs"
                      disabled={switching === org.id}
                      onClick={() => handleSwitch(org)}
                    >
                      {switching === org.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <><ArrowRight className="w-3.5 h-3.5 mr-1" /> Open</>}
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-md w-[95vw]">
          <DialogHeader>
            <DialogTitle>New organisation</DialogTitle>
            <DialogDescription>
              Each organisation keeps its own clients, invoices, tasks and staff.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate}>
            <div className="space-y-2 py-3">
              <Label htmlFor="new-org-name">Organisation name</Label>
              <Input
                id="new-org-name"
                autoFocus
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Branch office, second firm"
                required
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)} disabled={creating}>Cancel</Button>
              <Button type="submit" disabled={creating || !newName.trim()}>
                {creating ? <><Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> Creating</> : 'Create organisation'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Rename */}
      <Dialog open={!!renameTarget} onOpenChange={(o) => { if (!o && !renaming) setRenameTarget(null); }}>
        <DialogContent className="max-w-md w-[95vw]">
          <DialogHeader>
            <DialogTitle>Rename organisation</DialogTitle>
            <DialogDescription>The new name appears everywhere this organisation is listed.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleRename}>
            <div className="space-y-2 py-3">
              <Label htmlFor="rename-org">Organisation name</Label>
              <Input
                id="rename-org"
                autoFocus
                value={renameValue}
                onChange={(e) => setRenameValue(e.target.value)}
                required
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setRenameTarget(null)} disabled={renaming}>Cancel</Button>
              <Button type="submit" disabled={renaming || !renameValue.trim()}>
                {renaming ? 'Saving...' : 'Save name'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {deleteTarget && (
        <DeleteOrgDialog
          org={deleteTarget}
          onClose={() => setDeleteTarget(null)}
          onDeleted={async (result) => {
            setDeleteTarget(null);
            toast.success(`"${result.deletedOrg.name}" deleted`);
            if (result.activeOrgId && result.activeOrgId !== user.activeOrgId && onSwitchOrg) {
              await onSwitchOrg(result.activeOrgId, { keepView: true, silent: true });
            }
            await load();
          }}
        />
      )}
    </div>
  );
}

function DeleteOrgDialog({ org, onClose, onDeleted }) {
  const { call } = useApi();
  const [preview, setPreview] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [typed, setTyped] = useState('');
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await call(`organisations/${org.id}/deletion-preview`);
        if (!cancelled) setPreview(data.preview);
      } catch (e) {
        if (!cancelled) setLoadError(e.message || 'Could not work out what this would delete');
      }
    })();
    return () => { cancelled = true; };
  }, [org.id]);

  const name = String(org.name || '').trim();
  const matches = typed.trim() === name;

  const headline = [
    { key: 'clients', label: 'Clients', icon: Building2 },
    { key: 'invoices', label: 'Invoices', icon: Receipt },
    { key: 'tasks', label: 'Tasks', icon: ListChecks },
    { key: 'leads', label: 'Leads', icon: Target },
  ];
  const others = preview ? preview.records.filter(r => !['clients', 'invoices', 'tasks', 'leads'].includes(r.collection) && r.count > 0) : [];

  async function confirmDelete() {
    if (!matches || deleting) return;
    setDeleting(true);
    try {
      const result = await call(`organisations/${org.id}`, { method: 'DELETE', body: { confirmName: typed.trim() } });
      await onDeleted(result);
    } catch (e) {
      toast.error(e.message || 'Could not delete the organisation');
      setDeleting(false);
    }
  }

  return (
    <Dialog open onOpenChange={(o) => { if (!o && !deleting) onClose(); }}>
      <DialogContent className="max-w-lg w-[95vw] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-red-50 dark:bg-red-950/40 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400" />
            </div>
            <div>
              <DialogTitle className="text-base">Delete "{name}"?</DialogTitle>
              <DialogDescription className="text-xs">This cannot be undone.</DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {loadError ? (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
            {loadError}
          </div>
        ) : !preview ? (
          <div className="flex items-center gap-2 py-6 text-sm text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin" /> Working out exactly what will be deleted...
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {headline.map(h => (
                <div key={h.key} className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-800/50">
                  <h.icon className="w-3.5 h-3.5 text-slate-400" />
                  <div className="mt-1 text-lg font-bold text-slate-900 dark:text-slate-100">{preview.totals.byCollection[h.key] || 0}</div>
                  <div className="text-[10px] uppercase tracking-wide text-slate-500">{h.label}</div>
                </div>
              ))}
            </div>

            {others.length > 0 && (
              <div className="rounded-lg border border-slate-200 p-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-300">
                <span className="font-semibold text-slate-700 dark:text-slate-200">Also deleted: </span>
                {others.map(r => `${r.count} ${r.label.toLowerCase()}`).join(' · ')}
              </div>
            )}

            <div className="rounded-xl border border-red-200/70 bg-red-50/60 p-3 dark:border-red-900/50 dark:bg-red-950/20">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-red-700 dark:text-red-300">
                <Users className="w-3.5 h-3.5" /> Staff accounts deleted with this organisation ({preview.usersToDelete.length})
              </div>
              {preview.usersToDelete.length === 0 ? (
                <div className="mt-1 text-xs text-red-600/80 dark:text-red-300/80">
                  None. Every member also belongs to another organisation.
                </div>
              ) : (
                <ul className="mt-2 space-y-1">
                  {preview.usersToDelete.map(u => (
                    <li key={u.id} className="flex items-center justify-between gap-2 text-xs text-red-800 dark:text-red-200">
                      <span className="truncate font-medium">{u.name}</span>
                      <span className="shrink-0 rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-red-700 dark:bg-red-900/40 dark:text-red-200">
                        only here
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {preview.usersToUpdate.length > 0 && (
              <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/60 p-3 dark:border-emerald-900/50 dark:bg-emerald-950/20">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  <UserCheck className="w-3.5 h-3.5" /> Accounts kept, membership removed ({preview.usersToUpdate.length})
                </div>
                <ul className="mt-2 space-y-1">
                  {preview.usersToUpdate.map(u => (
                    <li key={u.id} className="flex items-center justify-between gap-2 text-xs text-emerald-800 dark:text-emerald-200">
                      <span className="truncate font-medium">{u.name}</span>
                      <span className="shrink-0 text-[10px] font-semibold uppercase text-emerald-700/80 dark:text-emerald-300/80">
                        stays in {u.remainingOrgCount} other organisation{u.remainingOrgCount === 1 ? '' : 's'}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-800/50 dark:text-slate-300">
              Organisations and records outside this one are not touched.
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="confirm-org-name" className="text-xs text-slate-600 dark:text-slate-300">
                Type <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">{name}</span> to confirm
              </Label>
              <Input
                id="confirm-org-name"
                autoFocus
                autoComplete="off"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                placeholder={name}
                className={typed && !matches ? 'border-red-300 focus-visible:ring-red-400' : ''}
              />
            </div>
          </div>
        )}

        <DialogFooter className="gap-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={deleting}>Cancel</Button>
          <Button
            type="button"
            onClick={confirmDelete}
            disabled={!matches || deleting || !preview}
            className="bg-red-600 hover:bg-red-500 text-white"
          >
            {deleting ? <><Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> Deleting</> : 'Delete organisation permanently'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}


// =================== ADMIN USERS ===================
// A single place to see every account in the practice, which organisations it
// belongs to, and to add or remove people. Removing follows the same
// deliberate pattern as deleting an organisation: show what will happen, then
// make the admin type the person's email address.
function AdminUsersView({ user }) {
  const { call } = useApi();
  const [users, setUsers] = useState([]);
  const [orgs, setOrgs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [orgFilter, setOrgFilter] = useState('all');
  const [addOpen, setAddOpen] = useState(false);
  const [removeTarget, setRemoveTarget] = useState(null);

  async function load() {
    setLoading(true);
    try {
      const data = await call('users?scope=all');
      setUsers(data.users || []);
      setOrgs(data.organisations || []);
    } catch (e) {
      toast.error(e.message || 'Could not load users');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, [user.activeOrgId]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter(u => {
      const memberships = u.memberships || [];
      if (orgFilter !== 'all' && !memberships.some(m => m.orgId === orgFilter)) return false;
      if (!q) return true;
      const hay = [u.name, u.email, ...memberships.map(m => `${m.name} ${m.role}`)].join(' ').toLowerCase();
      return hay.includes(q);
    });
  }, [users, query, orgFilter]);

  const totals = useMemo(() => ({
    total: users.length,
    admins: users.filter(u => (u.memberships || []).some(m => m.role === 'admin')).length,
    shared: users.filter(u => (u.memberships || []).length > 1).length,
    inactive: users.filter(u => !u.active).length,
  }), [users]);

  return (
    <div className="space-y-5">
      <div className="animate-fade-up relative overflow-hidden rounded-2xl border border-indigo-200/60 bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 p-5 text-white shadow-xl shadow-indigo-500/20 sm:p-6 dark:border-indigo-900/60">
        <div className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-white/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 left-8 h-64 w-64 rounded-full bg-fuchsia-300/25 blur-3xl" />
        <div className="relative flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-white/75">
              <UserCheck className="h-3.5 w-3.5" /> Users
            </div>
            <h1 className="mt-1.5 text-2xl font-bold tracking-tight sm:text-[26px]">Everyone who can sign in</h1>
            <p className="mt-1.5 max-w-xl text-sm text-white/80">
              Add a person to an organisation you administer, or remove someone and hand their open work to a colleague.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 backdrop-blur-sm">
              <div className="text-[10px] uppercase tracking-wider text-white/70">Users</div>
              <div className="text-lg font-bold leading-tight">{totals.total}</div>
            </div>
            <div className="rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 backdrop-blur-sm">
              <div className="text-[10px] uppercase tracking-wider text-white/70">Admins</div>
              <div className="text-lg font-bold leading-tight">{totals.admins}</div>
            </div>
            <div className="rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 backdrop-blur-sm">
              <div className="text-[10px] uppercase tracking-wider text-white/70">In 2+ orgs</div>
              <div className="text-lg font-bold leading-tight">{totals.shared}</div>
            </div>
            <Button onClick={() => setAddOpen(true)} className="bg-white text-indigo-700 shadow-md hover:bg-white/90">
              <Plus className="mr-1.5 h-4 w-4" /> Add user
            </Button>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, email or organisation"
            className="pl-9"
          />
        </div>
        <select
          value={orgFilter}
          onChange={(e) => setOrgFilter(e.target.value)}
          className="rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-sm focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
        >
          <option value="all">All organisations</option>
          {orgs.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
        </select>
        <Button variant="outline" size="icon" className="h-9 w-9 shrink-0" onClick={load} title="Refresh">
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
        </Button>
      </div>

      {loading && users.length === 0 ? (
        <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading users...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white/60 p-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900/40">
          No users match that search.
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map(u => {
            const initials = (u.name || u.email || '?')
              .split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0].toUpperCase()).join('');
            return (
              <div
                key={u.id}
                className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-500 text-sm font-bold text-white shadow-md shadow-indigo-500/25">
                    {initials || '?'}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {u.name || u.email}
                      </span>
                      {u.isSelf && (
                        <span className="shrink-0 rounded-full bg-indigo-50 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300">
                          you
                        </span>
                      )}
                    </div>
                    <div className="truncate text-xs text-slate-500 dark:text-slate-400">{u.email}</div>
                  </div>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                    u.active
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                      : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                  }`}>
                    {u.active ? 'active' : 'inactive'}
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {(u.memberships || []).length === 0 && (
                    <span className="rounded-md bg-amber-50 px-2 py-1 text-[10px] font-medium text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
                      no organisation
                    </span>
                  )}
                  {(u.memberships || []).map(m => (
                    <span
                      key={m.orgId}
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[10px] font-medium ${
                        m.role === 'admin'
                          ? 'border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-900/60 dark:bg-indigo-950/40 dark:text-indigo-300'
                          : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300'
                      }`}
                    >
                      {m.role === 'admin' && <ShieldCheck className="h-3 w-3" />}
                      <span className="max-w-[130px] truncate">{m.name}</span>
                      <span className="uppercase tracking-wide opacity-70">{m.role}</span>
                    </span>
                  ))}
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
                  <span className="text-[11px] text-slate-400 dark:text-slate-500">
                    {u.createdAt ? `Added ${new Date(u.createdAt).toLocaleDateString()}` : 'Added date not recorded'}
                  </span>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 text-xs text-red-500 hover:bg-red-50 hover:text-red-600 disabled:opacity-40 dark:hover:bg-red-950/40"
                    disabled={!u.canRemove}
                    title={u.isSelf ? 'You cannot remove your own account' : (u.canRemove ? 'Remove this user' : 'You do not administer any organisation this person belongs to')}
                    onClick={() => setRemoveTarget(u)}
                  >
                    <Trash2 className="mr-1 h-3.5 w-3.5" /> Remove
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {addOpen && (
        <AddUserDialog
          organisations={orgs}
          defaultOrgId={user.activeOrgId}
          onClose={() => setAddOpen(false)}
          onAdded={async () => { setAddOpen(false); await load(); }}
        />
      )}

      {removeTarget && (
        <RemoveUserDialog
          target={removeTarget}
          onClose={() => setRemoveTarget(null)}
          onRemoved={async (result) => {
            setRemoveTarget(null);
            toast.success(
              result.mode === 'account_deleted'
                ? `${removeTarget.name || removeTarget.email} removed`
                : `${removeTarget.name || removeTarget.email} removed from ${result.orgName || 'the organisation'}`
            );
            await load();
          }}
        />
      )}
    </div>
  );
}

function AddUserDialog({ organisations, defaultOrgId, onClose, onAdded }) {
  const { call } = useApi();
  const [form, setForm] = useState({
    name: '',
    email: '',
    role: 'staff',
    orgId: defaultOrgId || (organisations[0] ? organisations[0].id : ''),
    password: '',
  });
  const [saving, setSaving] = useState(false);
  const [created, setCreated] = useState(null);

  function set(key, value) { setForm(f => ({ ...f, [key]: value })); }

  async function submit(e) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const data = await call('users', {
        method: 'POST',
        body: {
          name: form.name.trim(),
          email: form.email.trim(),
          role: form.role,
          orgId: form.orgId,
          password: form.password || undefined,
        },
      });
      if (data.initialPassword) {
        setCreated({ email: form.email.trim(), password: data.initialPassword });
      } else {
        toast.success('User added');
        await onAdded();
      }
    } catch (err) {
      toast.error(err.message || 'Could not add the user');
    } finally {
      setSaving(false);
    }
  }

  if (created) {
    return (
      <Dialog open onOpenChange={onClose}>
        <DialogContent className="w-[95vw] max-w-md">
          <DialogHeader>
            <DialogTitle>User added</DialogTitle>
            <DialogDescription>
              Share this password with {created.email} over a channel you trust. It is shown once and cannot be looked up later.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <Label className="text-xs text-slate-500">Password</Label>
            <div className="flex items-center gap-2">
              <Input readOnly value={created.password} className="font-mono text-sm" onFocus={(e) => e.target.select()} />
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  if (typeof navigator !== 'undefined' && navigator.clipboard) {
                    navigator.clipboard.writeText(created.password).then(
                      () => toast.success('Password copied'),
                      () => toast.error('Could not copy. Select the text and copy it.')
                    );
                  }
                }}
              >
                Copy
              </Button>
            </div>
            <p className="text-xs text-slate-500">
              They can change it from My Profile once they sign in.
            </p>
          </div>
          <DialogFooter>
            <Button onClick={onAdded}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open onOpenChange={(o) => { if (!o && !saving) onClose(); }}>
      <DialogContent className="w-[95vw] max-w-md">
        <DialogHeader>
          <DialogTitle>Add a user</DialogTitle>
          <DialogDescription>
            They get their own login and can only see the organisation you put them in.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="new-user-name" className="text-xs">Name</Label>
            <Input id="new-user-name" value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="Full name" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="new-user-email" className="text-xs">Email</Label>
            <Input
              id="new-user-email"
              type="email"
              required
              value={form.email}
              onChange={(e) => set('email', e.target.value)}
              placeholder="name@example.com"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="new-user-org" className="text-xs">Organisation</Label>
              <select
                id="new-user-org"
                value={form.orgId}
                onChange={(e) => set('orgId', e.target.value)}
                className="w-full rounded-md border border-slate-200 bg-white px-2 py-2 text-sm text-slate-700 shadow-sm focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
              >
                {organisations.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="new-user-role" className="text-xs">Role</Label>
              <select
                id="new-user-role"
                value={form.role}
                onChange={(e) => set('role', e.target.value)}
                className="w-full rounded-md border border-slate-200 bg-white px-2 py-2 text-sm capitalize text-slate-700 shadow-sm focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
              >
                {ROLES.map(r => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="new-user-password" className="text-xs">Password</Label>
            <Input
              id="new-user-password"
              value={form.password}
              onChange={(e) => set('password', e.target.value)}
              placeholder="Leave blank to generate one"
              autoComplete="new-password"
            />
            <p className="text-[11px] text-slate-500">
              Leave it blank and the app makes a random password and shows it to you once.
            </p>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
            <Button type="submit" disabled={saving || !form.email.trim() || !form.orgId}>
              {saving ? <><Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> Adding</> : 'Add user'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function RemoveUserDialog({ target, onClose, onRemoved }) {
  const { call } = useApi();
  const manageable = (target.memberships || []).filter(m => m.canManage);
  const [orgId, setOrgId] = useState(manageable.length > 0 ? manageable[0].orgId : null);
  const [preview, setPreview] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [typed, setTyped] = useState('');
  const [reassignTo, setReassignTo] = useState('');
  const [removing, setRemoving] = useState(false);

  useEffect(() => {
    if (!orgId) return;
    let cancelled = false;
    setPreview(null);
    setLoadError('');
    (async () => {
      try {
        const data = await call(`users/${target.id}/removal-preview?orgId=${encodeURIComponent(orgId)}`);
        if (!cancelled) {
          setPreview(data.preview);
          setReassignTo(data.preview.defaultReassignTo || '');
        }
      } catch (e) {
        if (!cancelled) setLoadError(e.message || 'Could not work out what this would remove');
      }
    })();
    return () => { cancelled = true; };
  }, [orgId, target.id]);

  const email = String((preview && preview.user && preview.user.email) || target.email || '').trim();
  const matches = typed.trim().toLowerCase() === email.toLowerCase();
  const counts = (preview && preview.counts) || {};
  const totalRecords = (counts.tasks || 0) + (counts.departmentTasks || 0) + (counts.leads || 0) + (counts.appointments || 0);
  const deletingAccount = preview && preview.mode === 'account_deleted';

  async function confirmRemove() {
    if (!matches || removing || !preview) return;
    setRemoving(true);
    try {
      const result = await call(`users/${target.id}`, {
        method: 'DELETE',
        body: {
          orgId,
          confirmEmail: typed.trim(),
          reassignTo: reassignTo || undefined,
        },
      });
      await onRemoved(result);
    } catch (e) {
      toast.error(e.message || 'Could not remove the user');
      setRemoving(false);
    }
  }

  return (
    <Dialog open onOpenChange={(o) => { if (!o && !removing) onClose(); }}>
      <DialogContent className="max-h-[90vh] w-[95vw] max-w-lg overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-50 dark:bg-red-950/40">
              <AlertTriangle className="h-5 w-5 text-red-600 dark:text-red-400" />
            </div>
            <div>
              <DialogTitle className="text-base">Remove {target.name || target.email}?</DialogTitle>
              <DialogDescription className="text-xs">Check what happens below before you confirm.</DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {loadError ? (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
            {loadError}
          </div>
        ) : !preview ? (
          <div className="flex items-center gap-2 py-6 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" /> Working out what this user is attached to...
          </div>
        ) : (
          <div className="space-y-4">
            {manageable.length > 1 && (
              <div className="space-y-1.5">
                <Label htmlFor="remove-user-org" className="text-xs text-slate-600 dark:text-slate-300">Organisation</Label>
                <select
                  id="remove-user-org"
                  value={orgId}
                  onChange={(e) => { setOrgId(e.target.value); setTyped(''); }}
                  className="w-full rounded-md border border-slate-200 bg-white px-2 py-2 text-sm text-slate-700 shadow-sm focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
                >
                  {manageable.map(m => <option key={m.orgId} value={m.orgId}>{m.name}</option>)}
                </select>
              </div>
            )}

            <div className={`rounded-xl border p-3 ${deletingAccount ? 'border-red-200/70 bg-red-50/60 dark:border-red-900/50 dark:bg-red-950/20' : 'border-emerald-200/70 bg-emerald-50/60 dark:border-emerald-900/50 dark:bg-emerald-950/20'}`}>
              <div className={`text-xs font-semibold ${deletingAccount ? 'text-red-700 dark:text-red-300' : 'text-emerald-700 dark:text-emerald-300'}`}>
                {deletingAccount ? 'Their account is deleted permanently' : 'Their account is kept'}
              </div>
              <p className={`mt-1 text-xs ${deletingAccount ? 'text-red-700/90 dark:text-red-200/90' : 'text-emerald-700/90 dark:text-emerald-200/90'}`}>
                {deletingAccount
                  ? `${preview.user.name || preview.user.email} only belongs to ${preview.org.name}, so the login goes with the membership. This cannot be undone.`
                  : `${preview.user.name || preview.user.email} is also in ${preview.remainingOrgs.length} other organisation${preview.remainingOrgs.length === 1 ? '' : 's'}, so only the membership of ${preview.org.name} is removed.`}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                { key: 'tasks', label: 'Tasks', icon: ListChecks },
                { key: 'leads', label: 'Leads', icon: Target },
                { key: 'departmentTasks', label: 'Dept tasks', icon: Landmark },
                { key: 'appointments', label: 'Appointments', icon: CalendarCheck },
              ].map(c => (
                <div key={c.key} className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-800/50">
                  <c.icon className="h-3.5 w-3.5 text-slate-400" />
                  <div className="mt-1 text-lg font-bold text-slate-900 dark:text-slate-100">{counts[c.key] || 0}</div>
                  <div className="text-[10px] uppercase tracking-wide text-slate-500">{c.label}</div>
                </div>
              ))}
            </div>

            {totalRecords > 0 ? (
              <div className="space-y-1.5">
                <Label htmlFor="remove-user-reassign" className="text-xs text-slate-600 dark:text-slate-300">
                  {deletingAccount ? 'Hand their work to' : 'Nothing to hand over in this organisation'}
                </Label>
                <select
                  id="remove-user-reassign"
                  value={reassignTo}
                  onChange={(e) => setReassignTo(e.target.value)}
                  disabled={!deletingAccount}
                  className="w-full rounded-md border border-slate-200 bg-white px-2 py-2 text-sm text-slate-700 shadow-sm focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:opacity-60 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
                >
                  {(preview.reassignCandidates || []).map(c => (
                    <option key={c.id} value={c.id}>{c.name || c.email}{c.id === preview.defaultReassignTo ? ' (you)' : ''}</option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-500">
                  {deletingAccount
                    ? `${totalRecords} open record${totalRecords === 1 ? '' : 's'} move to this person so nothing is left pointing at a deleted account.`
                    : 'Their records stay with the organisation and stay assigned to them.'}
                </p>
              </div>
            ) : (
              <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-800/50 dark:text-slate-300">
                Nothing is assigned to them in {preview.org.name}.
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="confirm-user-email" className="text-xs text-slate-600 dark:text-slate-300">
                Type <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">{email}</span> to confirm
              </Label>
              <Input
                id="confirm-user-email"
                autoFocus
                autoComplete="off"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                placeholder={email}
                className={typed && !matches ? 'border-red-300 focus-visible:ring-red-400' : ''}
              />
            </div>
          </div>
        )}

        <DialogFooter className="gap-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={removing}>Cancel</Button>
          <Button
            type="button"
            onClick={confirmRemove}
            disabled={!matches || removing || !preview}
            className="bg-red-600 text-white hover:bg-red-500"
          >
            {removing
              ? <><Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> Removing</>
              : (deletingAccount ? 'Delete user permanently' : 'Remove from organisation')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// =================== APPOINTMENTS ===================
function AppointmentsView({ user, viewParams = {}, setView }) {
  const { call } = useApi();
  const [appointments, setAppointments] = useState([]);
  const [clients, setClients] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');

  const [viewMode, setViewMode] = useState(user.role === 'admin' ? 'all' : 'my');
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('all');

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  useEffect(() => {
    const handler = setTimeout(() => { setDebouncedQ(q); }, 300);
    return () => clearTimeout(handler);
  }, [q]);

  async function loadUsersAndClients() {
    try {
      const [uRes, cRes] = await Promise.all([
        call('users'),
        call('clients')
      ]);
      if (uRes.users) setUsers(uRes.users);
      if (cRes.clients) setClients(cRes.clients);
    } catch (e) {
      console.error(e);
    }
  }

  async function load() {
    setLoading(true);
    try {
      let query = `appointments?limit=100&viewMode=${viewMode}`;
      if (debouncedQ) query += `&q=${encodeURIComponent(debouncedQ)}`;
      if (typeFilter !== 'all') query += `&type=${typeFilter}`;
      if (statusFilter !== 'all') query += `&status=${statusFilter}`;

      const todayStr = new Date().toISOString().slice(0, 10);
      if (dateFilter === 'today') {
        query += `&date=${todayStr}`;
      }

      const res = await call(query);
      let list = res.appointments || res.data || [];

      if (dateFilter === 'upcoming') {
        list = list.filter(a => a.date >= todayStr && a.status === 'Scheduled');
      } else if (dateFilter === 'this_month') {
        const currentMonthPrefix = todayStr.slice(0, 7);
        list = list.filter(a => (a.date || '').startsWith(currentMonthPrefix));
      }

      setAppointments(list);
    } catch (e) {
      toast.error(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadUsersAndClients();
  }, []);

  useEffect(() => {
    load();
  }, [debouncedQ, viewMode, typeFilter, statusFilter, dateFilter]);

  async function handleMarkCompleted(id) {
    try {
      await call(`appointments/${id}`, {
        method: 'PUT',
        body: { status: 'Completed' }
      });
      toast.success('Appointment marked as completed');
      load();
    } catch (e) {
      toast.error(e.message);
    }
  }

  async function handleDelete(id) {
    if (!confirm('Are you sure you want to delete this appointment?')) return;
    try {
      await call(`appointments/${id}`, { method: 'DELETE' });
      toast.success('Appointment deleted');
      load();
    } catch (e) {
      toast.error(e.message);
    }
  }

  function openGoogleCalendar(a) {
    const title = encodeURIComponent(a.title || 'Appointment');
    const details = encodeURIComponent(`${a.notes || ''}\nClient: ${a.clientName || 'N/A'}\nAssigned Staff: ${(a.assignedUserNames || []).join(', ')}`);
    const location = encodeURIComponent(a.locationAddress || (a.type === 'in_office' ? 'Office' : 'Client Site'));

    const dStr = (a.date || new Date().toISOString().slice(0,10)).replace(/-/g, '');
    const sTime = (a.startTime || '10:00').replace(':', '') + '00';
    const eTime = (a.endTime || '11:00').replace(':', '') + '00';

    const dates = `${dStr}T${sTime}/${dStr}T${eTime}`;
    const url = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${dates}&details=${details}&location=${location}`;
    window.open(url, '_blank');
  }

  const todayStr = new Date().toISOString().slice(0, 10);
  const totalCount = appointments.length;
  const inOfficeCount = appointments.filter(a => a.type === 'in_office').length;
  const clientVisitCount = appointments.filter(a => a.type === 'client_visit').length;
  const todayCount = appointments.filter(a => a.date === todayStr).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Appointments & Visits"
        subtitle="Schedule and manage in-office meetings and client site visits across team members"
        action={
          <Button onClick={() => { setEditing(null); setOpen(true); }} className="bg-indigo-600 hover:bg-indigo-700 text-white gap-2 shadow-sm">
            <Plus className="w-4 h-4" /> Schedule Appointment
          </Button>
        }
      />

      {/* Quick Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="p-4 flex items-center gap-3 bg-gradient-to-br from-indigo-50/50 to-white border-indigo-100">
          <div className="p-2.5 rounded-lg bg-indigo-100 text-indigo-700">
            <CalendarCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="text-2xl font-bold text-slate-900">{totalCount}</div>
            <div className="text-xs font-medium text-slate-500">Total Listed</div>
          </div>
        </Card>

        <Card className="p-4 flex items-center gap-3 bg-gradient-to-br from-blue-50/50 to-white border-blue-100">
          <div className="p-2.5 rounded-lg bg-blue-100 text-blue-700">
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <div className="text-2xl font-bold text-blue-900">{inOfficeCount}</div>
            <div className="text-xs font-medium text-slate-500">In-Office Meetings</div>
          </div>
        </Card>

        <Card className="p-4 flex items-center gap-3 bg-gradient-to-br from-amber-50/50 to-white border-amber-100">
          <div className="p-2.5 rounded-lg bg-amber-100 text-amber-700">
            <MapPin className="w-5 h-5" />
          </div>
          <div>
            <div className="text-2xl font-bold text-amber-900">{clientVisitCount}</div>
            <div className="text-xs font-medium text-slate-500">Client Visits</div>
          </div>
        </Card>

        <Card className="p-4 flex items-center gap-3 bg-gradient-to-br from-emerald-50/50 to-white border-emerald-100">
          <div className="p-2.5 rounded-lg bg-emerald-100 text-emerald-700">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <div className="text-2xl font-bold text-emerald-900">{todayCount}</div>
            <div className="text-xs font-medium text-slate-500">Scheduled Today</div>
          </div>
        </Card>
      </div>

      {/* Filter and Control Bar */}
      <Card className="p-4 space-y-3 bg-slate-50/50">
        <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <Input
              placeholder="Search title, client, staff, location..."
              value={q}
              onChange={e => setQ(e.target.value)}
              className="pl-9 bg-white"
            />
            {q && (
              <button onClick={() => setQ('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* View Mode Toggle */}
            <div className="bg-slate-200 p-0.5 rounded-lg flex items-center text-xs font-medium">
              <button
                type="button"
                onClick={() => setViewMode('my')}
                className={`px-3 py-1.5 rounded-md transition ${viewMode === 'my' ? 'bg-white text-indigo-700 shadow-sm font-semibold' : 'text-slate-600 hover:text-slate-900'}`}
              >
                My Appointments
              </button>
              <button
                type="button"
                onClick={() => setViewMode('all')}
                className={`px-3 py-1.5 rounded-md transition ${viewMode === 'all' ? 'bg-white text-indigo-700 shadow-sm font-semibold' : 'text-slate-600 hover:text-slate-900'}`}
              >
                All Team ({users.length || 'Team'})
              </button>
            </div>

            {/* Type Filter */}
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="w-[140px] bg-white h-9 text-xs">
                <SelectValue placeholder="All Types" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="in_office">🏢 In-Office</SelectItem>
                <SelectItem value="client_visit">🚗 Client Visit</SelectItem>
              </SelectContent>
            </Select>

            {/* Status Filter */}
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[140px] bg-white h-9 text-xs">
                <SelectValue placeholder="All Statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="Scheduled">Scheduled</SelectItem>
                <SelectItem value="Completed">Completed</SelectItem>
                <SelectItem value="Rescheduled">Rescheduled</SelectItem>
                <SelectItem value="Cancelled">Cancelled</SelectItem>
              </SelectContent>
            </Select>

            {/* Date Filter */}
            <Select value={dateFilter} onValueChange={setDateFilter}>
              <SelectTrigger className="w-[140px] bg-white h-9 text-xs">
                <SelectValue placeholder="All Dates" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Dates</SelectItem>
                <SelectItem value="today">Today</SelectItem>
                <SelectItem value="upcoming">Upcoming</SelectItem>
                <SelectItem value="this_month">This Month</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </Card>

      {/* Appointments List Grid */}
      {loading ? (
        <div className="py-12 text-center text-slate-500 flex flex-col items-center gap-2">
          <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
          <span className="text-sm">Loading appointments...</span>
        </div>
      ) : appointments.length === 0 ? (
        <Card className="p-12 text-center border-dashed">
          <CalendarCheck className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-slate-800 mb-1">No appointments found</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto mb-4">
            {q || typeFilter !== 'all' || statusFilter !== 'all' || dateFilter !== 'all'
              ? 'Try adjusting your search query or filters.'
              : 'Schedule your first in-office meeting or client site visit.'}
          </p>
          <Button size="sm" onClick={() => { setEditing(null); setOpen(true); }} className="bg-indigo-600 text-white">
            <Plus className="w-4 h-4 mr-1.5" /> Schedule Appointment
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {appointments.map(a => {
            const isToday = a.date === todayStr;
            const isCompleted = a.status === 'Completed';
            const isCancelled = a.status === 'Cancelled';

            return (
              <Card key={a.id} className={`flex flex-col justify-between hover:shadow-md transition-all border ${
                isToday ? 'border-indigo-300 bg-indigo-50/20' : 'border-slate-200 bg-white'
              }`}>
                <div className="p-4 space-y-3">
                  {/* Card Header Badges */}
                  <div className="flex items-start justify-between gap-2">
                    <Badge variant="outline" className={
                      a.type === 'client_visit'
                        ? 'bg-amber-50 text-amber-800 border-amber-200 font-medium text-[11px] gap-1'
                        : 'bg-indigo-50 text-indigo-800 border-indigo-200 font-medium text-[11px] gap-1'
                    }>
                      {a.type === 'client_visit' ? <MapPin className="w-3 h-3 text-amber-600" /> : <Building2 className="w-3 h-3 text-indigo-600" />}
                      {a.type === 'client_visit' ? 'Client Visit' : 'In-Office'}
                    </Badge>

                    <Badge className={`text-[11px] font-semibold ${
                      isCompleted ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' :
                      isCancelled ? 'bg-red-100 text-red-800 border border-red-300' :
                      a.status === 'Rescheduled' ? 'bg-purple-100 text-purple-800 border border-purple-300' :
                      'bg-blue-100 text-blue-800 border border-blue-300'
                    }`}>
                      {a.status || 'Scheduled'}
                    </Badge>
                  </div>

                  {/* Title */}
                  <div>
                    <h4 className="font-bold text-slate-900 text-base leading-snug">{a.title}</h4>
                    {a.clientName && (
                      <div className="text-xs font-semibold text-indigo-600 flex items-center gap-1 mt-1">
                        <Building2 className="w-3.5 h-3.5" />
                        <span>Client: {a.clientName}</span>
                      </div>
                    )}
                  </div>

                  {/* Date, Time & Location */}
                  <div className="space-y-1.5 text-xs text-slate-600 bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                    <div className="flex items-center gap-2 font-medium text-slate-800">
                      <Calendar className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                      <span>{a.date ? new Date(a.date + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : '-'}</span>
                      {isToday && <Badge className="bg-indigo-600 text-white text-[9px] px-1.5 py-0">Today</Badge>}
                    </div>

                    <div className="flex items-center gap-2">
                      <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{a.startTime || '10:00'} - {a.endTime || '11:00'}</span>
                    </div>

                    {a.locationAddress && (
                      <div className="flex items-start gap-2 text-slate-600">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                        <span className="line-clamp-2">{a.locationAddress}</span>
                      </div>
                    )}
                  </div>

                  {/* Assignees */}
                  <div className="pt-1">
                    <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1 flex items-center gap-1">
                      <UserCheck className="w-3 h-3 text-indigo-500" /> Assigned Staff:
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {(a.assignedUserNames && a.assignedUserNames.length ? a.assignedUserNames : [a.createdByName || 'Self']).map((name, idx) => (
                        <Badge key={idx} variant="secondary" className="bg-slate-100 text-slate-700 text-[10px] font-medium border border-slate-200">
                          {name}
                        </Badge>
                      ))}
                    </div>
                  </div>

                  {a.notes && (
                    <div className="text-xs text-slate-500 bg-amber-50/50 p-2 rounded border border-amber-100/60 line-clamp-2">
                      <span className="font-semibold text-amber-900">Notes: </span>{a.notes}
                    </div>
                  )}
                </div>

                {/* Card Footer Actions */}
                <div className="p-3 bg-slate-50 border-t flex items-center justify-between gap-1 text-xs">
                  <div className="flex items-center gap-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 px-2 text-xs text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50"
                      onClick={() => openGoogleCalendar(a)}
                      title="Add to Google Calendar"
                    >
                      <Share2 className="w-3.5 h-3.5 mr-1" /> Calendar
                    </Button>
                  </div>

                  <div className="flex items-center gap-1">
                    {!isCompleted && !isCancelled && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 px-2 text-xs text-emerald-700 border-emerald-200 bg-emerald-50 hover:bg-emerald-100"
                        onClick={() => handleMarkCompleted(a.id)}
                        title="Mark Completed"
                      >
                        <CheckSquare className="w-3.5 h-3.5 mr-1 text-emerald-600" /> Done
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 w-7 p-0 text-slate-600 hover:text-slate-900 hover:bg-slate-200"
                      onClick={() => { setEditing(a); setOpen(true); }}
                      title="Edit Appointment"
                    >
                      <Edit className="w-3.5 h-3.5" />
                    </Button>
                    {(user.role === 'admin' || a.createdBy === user.id) && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 w-7 p-0 text-slate-400 hover:text-red-600 hover:bg-red-50"
                        onClick={() => handleDelete(a.id)}
                        title="Delete Appointment"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Appointment Form Modal */}
      {open && (
        <AppointmentFormDialog
          appointmentToEdit={editing}
          clients={clients}
          users={users}
          currentUser={user}
          onClose={() => { setOpen(false); setEditing(null); }}
          onSaved={() => { setOpen(false); setEditing(null); load(); }}
        />
      )}
    </div>
  );
}

function AppointmentFormDialog({ appointmentToEdit, clients = [], users = [], currentUser, onClose, onSaved }) {
  const { call } = useApi();
  const [f, setF] = useState({
    id: appointmentToEdit?.id,
    title: appointmentToEdit?.title || '',
    type: appointmentToEdit?.type || 'in_office',
    clientId: appointmentToEdit?.clientId || '',
    clientName: appointmentToEdit?.clientName || '',
    locationAddress: appointmentToEdit?.locationAddress || '',
    date: appointmentToEdit?.date || new Date().toISOString().slice(0, 10),
    startTime: appointmentToEdit?.startTime || '10:00',
    endTime: appointmentToEdit?.endTime || '11:00',
    status: appointmentToEdit?.status || 'Scheduled',
    assignedUserIds: appointmentToEdit?.assignedUserIds && appointmentToEdit.assignedUserIds.length ? appointmentToEdit.assignedUserIds : [currentUser.id],
    notes: appointmentToEdit?.notes || ''
  });
  const [saving, setSaving] = useState(false);

  function handleClientSelect(clientId) {
    if (!clientId) {
      setF(prev => ({ ...prev, clientId: '', clientName: '' }));
      return;
    }
    const c = clients.find(x => x.id === clientId);
    if (c) {
      setF(prev => ({
        ...prev,
        clientId: c.id,
        clientName: c.name,
        locationAddress: prev.type === 'client_visit' ? (c.address || c.company || prev.locationAddress) : prev.locationAddress
      }));
    }
  }

  function handleTypeChange(type) {
    setF(prev => {
      let loc = prev.locationAddress;
      if (type === 'in_office' && (!loc || (prev.clientId && loc === clients.find(c => c.id === prev.clientId)?.address))) {
        loc = 'Main Office — Meeting Room';
      } else if (type === 'client_visit' && prev.clientId) {
        const c = clients.find(x => x.id === prev.clientId);
        if (c && c.address) loc = c.address;
      }
      return { ...prev, type, locationAddress: loc };
    });
  }

  function toggleUserAssign(userId) {
    setF(prev => {
      const current = prev.assignedUserIds || [];
      if (current.includes(userId)) {
        if (current.length === 1) {
          toast.error('Appointment must have at least one assigned user');
          return prev;
        }
        return { ...prev, assignedUserIds: current.filter(id => id !== userId) };
      } else {
        return { ...prev, assignedUserIds: [...current, userId] };
      }
    });
  }

  function selectAllUsers() {
    setF(prev => ({ ...prev, assignedUserIds: users.map(u => u.id) }));
  }

  function selectSelfOnly() {
    setF(prev => ({ ...prev, assignedUserIds: [currentUser.id] }));
  }

  async function submit(e) {
    e.preventDefault();
    if (!f.title.trim()) { toast.error('Title is required'); return; }
    if (!f.date) { toast.error('Date is required'); return; }
    if (!f.assignedUserIds || !f.assignedUserIds.length) { toast.error('Select at least one assigned user'); return; }

    setSaving(true);
    try {
      if (f.id) {
        await call(`appointments/${f.id}`, { method: 'PUT', body: f });
        toast.success('Appointment updated');
      } else {
        await call('appointments', { method: 'POST', body: f });
        toast.success('Appointment scheduled');
      }
      onSaved();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-2xl w-[95vw] max-h-[90vh] overflow-y-auto p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle>{f.id ? 'Edit Appointment' : 'Schedule New Appointment'}</DialogTitle>
          <DialogDescription>
            Record in-office client meetings or team site visits. Assign one or multiple staff members.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-4 py-2">
          {/* Appointment Type Toggle */}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-slate-700">Appointment Type</Label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => handleTypeChange('in_office')}
                className={`p-3 rounded-lg border text-left flex items-center gap-3 transition ${
                  f.type === 'in_office'
                    ? 'border-indigo-600 bg-indigo-50/80 text-indigo-950 ring-2 ring-indigo-500/20 font-semibold'
                    : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                }`}
              >
                <div className={`p-2 rounded-md ${f.type === 'in_office' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-500'}`}>
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-sm">In-Office Meeting</div>
                  <div className="text-xs text-slate-500 font-normal">Meeting at office / branch</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleTypeChange('client_visit')}
                className={`p-3 rounded-lg border text-left flex items-center gap-3 transition ${
                  f.type === 'client_visit'
                    ? 'border-amber-600 bg-amber-50/80 text-amber-950 ring-2 ring-amber-500/20 font-semibold'
                    : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                }`}
              >
                <div className={`p-2 rounded-md ${f.type === 'client_visit' ? 'bg-amber-600 text-white' : 'bg-slate-100 text-slate-500'}`}>
                  <MapPin className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-sm">Client Visit / On-Site</div>
                  <div className="text-xs text-slate-500 font-normal">Travel to client location / site</div>
                </div>
              </button>
            </div>
          </div>

          {/* Title */}
          <div className="space-y-1.5">
            <Label htmlFor="appt-title" className="text-xs font-semibold text-slate-700">Title / Subject *</Label>
            <Input
              id="appt-title"
              placeholder="e.g. Annual Tax Audit Discussion, GST Return Verification"
              value={f.title}
              onChange={e => setF({ ...f, title: e.target.value })}
              required
            />
          </div>

          {/* Client & Location */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-700">Linked Client (Optional)</Label>
              <Select value={f.clientId || 'none'} onValueChange={v => handleClientSelect(v === 'none' ? '' : v)}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select client..." />
                </SelectTrigger>
                <SelectContent className="max-h-60">
                  <SelectItem value="none">-- No Client / General --</SelectItem>
                  {clients.map(c => (
                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="appt-location" className="text-xs font-semibold text-slate-700">
                {f.type === 'in_office' ? 'Room / Branch Name' : 'Client Address / Venue'}
              </Label>
              <Input
                id="appt-location"
                placeholder={f.type === 'in_office' ? 'e.g. Conference Room A, Cabin 3' : 'e.g. Plot 45, Industrial Estate, MIDC'}
                value={f.locationAddress}
                onChange={e => setF({ ...f, locationAddress: e.target.value })}
              />
            </div>
          </div>

          {/* Date, Start Time, End Time & Status */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="appt-date" className="text-xs font-semibold text-slate-700">Date *</Label>
              <Input
                id="appt-date"
                type="date"
                value={f.date}
                onChange={e => setF({ ...f, date: e.target.value })}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="appt-start" className="text-xs font-semibold text-slate-700">Start Time</Label>
              <Input
                id="appt-start"
                type="time"
                value={f.startTime}
                onChange={e => setF({ ...f, startTime: e.target.value })}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="appt-end" className="text-xs font-semibold text-slate-700">End Time</Label>
              <Input
                id="appt-end"
                type="time"
                value={f.endTime}
                onChange={e => setF({ ...f, endTime: e.target.value })}
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-700">Status</Label>
              <Select value={f.status} onValueChange={v => setF({ ...f, status: v })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Scheduled">Scheduled</SelectItem>
                  <SelectItem value="Completed">Completed</SelectItem>
                  <SelectItem value="Rescheduled">Rescheduled</SelectItem>
                  <SelectItem value="Cancelled">Cancelled</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Assignees (Multi-User Staff Assignment) */}
          <div className="space-y-2 p-3.5 rounded-lg border bg-slate-50/80">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <Label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <UserCheck className="w-4 h-4 text-indigo-600" /> Assigned Staff / Team Members
                </Label>
                <p className="text-[11px] text-slate-500">
                  {currentUser.role === 'admin'
                    ? 'Admin Assignment: Select one or multiple team members for this appointment.'
                    : 'Assign yourself or team members attending this appointment.'}
                </p>
              </div>

              <div className="flex gap-2 text-xs">
                <button type="button" onClick={selectSelfOnly} className="text-indigo-600 hover:underline">Myself only</button>
                <span className="text-slate-300">|</span>
                <button type="button" onClick={selectAllUsers} className="text-indigo-600 hover:underline">Select all</button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 max-h-40 overflow-y-auto">
              {users.map(u => {
                const isAssigned = (f.assignedUserIds || []).includes(u.id);
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => toggleUserAssign(u.id)}
                    className={`p-2 rounded-md border text-left text-xs flex items-center justify-between transition ${
                      isAssigned
                        ? 'bg-indigo-100/70 border-indigo-300 text-indigo-900 font-semibold'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <div className={`w-3.5 h-3.5 rounded flex items-center justify-center text-[10px] ${
                        isAssigned ? 'bg-indigo-600 text-white' : 'border border-slate-300 bg-white'
                      }`}>
                        {isAssigned && '✓'}
                      </div>
                      <span className="truncate">{u.name}</span>
                    </div>
                    <span className="text-[10px] text-slate-400 capitalize">{u.role}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Agenda / Notes */}
          <div className="space-y-1.5">
            <Label htmlFor="appt-notes" className="text-xs font-semibold text-slate-700">Agenda / Notes</Label>
            <Textarea
              id="appt-notes"
              placeholder="Meeting discussion points, documents required, key outcomes..."
              rows={3}
              value={f.notes}
              onChange={e => setF({ ...f, notes: e.target.value })}
            />
          </div>

          <DialogFooter className="pt-2 border-t">
            <Button type="button" variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
            <Button type="submit" disabled={saving} className="bg-indigo-600 hover:bg-indigo-700 text-white">
              {saving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              {saving ? 'Saving...' : f.id ? 'Update Appointment' : 'Schedule Appointment'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}


// =================== DEPARTMENT MODULE ===================
const DEPARTMENT_LIST = [
  'Income Tax',
  'GST / Indirect Taxes',
  'MCA / RoC',
  'DGFT',
  'Customs & Central Excise',
  'EPF / ESIC',
  'Local Authorities / Municipal',
  'RBI / FEMA',
  'Other Department',
];

const MATTER_TYPES = [
  'Notice Reply',
  'Hearing / Personal Appearance',
  'Scrutiny / Assessment',
  'Rectification / Appeal',
  'Physical Department Visit',
  'Document Submission',
  'Summons / Survey',
  'Refund Follow-up',
  'Registration / License',
  'Other Proceeding',
];

const DEPT_STATUSES = [
  'Pending',
  'In Progress',
  'Awaiting Department Response',
  'Hearing Scheduled',
  'Completed',
  'Closed / Order Passed',
];

function getDeptBadgeColor(dept) {
  switch (dept) {
    case 'Income Tax': return 'bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-950/80 dark:text-blue-300 dark:border-blue-800';
    case 'GST / Indirect Taxes': return 'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/80 dark:text-emerald-300 dark:border-emerald-800';
    case 'MCA / RoC': return 'bg-indigo-100 text-indigo-800 border-indigo-200 dark:bg-indigo-950/80 dark:text-indigo-300 dark:border-indigo-800';
    case 'DGFT': return 'bg-violet-100 text-violet-800 border-violet-200 dark:bg-violet-950/80 dark:text-violet-300 dark:border-violet-800';
    case 'Customs & Central Excise': return 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/80 dark:text-amber-300 dark:border-amber-800';
    case 'EPF / ESIC': return 'bg-cyan-100 text-cyan-800 border-cyan-200 dark:bg-cyan-950/80 dark:text-cyan-300 dark:border-cyan-800';
    default: return 'bg-slate-100 text-slate-800 border-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700';
  }
}

function DepartmentView({ user, viewParams, setView }) {
  const { call } = useApi();
  const [tasks, setTasks] = useState([]);
  const [users, setUsers] = useState([]);
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [checkingReminders, setCheckingReminders] = useState(false);

  // Filters & State
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState(viewParams?.department || 'all');
  const [statusFilter, setStatusFilter] = useState(viewParams?.status || 'all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [assigneeFilter, setAssigneeFilter] = useState(viewParams?.assignedTo || 'all');
  const [quickFilter, setQuickFilter] = useState('all'); // all, due_2_days, due_today, overdue, visits, completed

  const [openForm, setOpenForm] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [detailTask, setDetailTask] = useState(null);

  async function loadData() {
    setLoading(true);
    try {
      const [tasksRes, usersRes, clientsRes] = await Promise.all([
        call('department-tasks?limit=500'),
        call('users'),
        call('clients').catch(() => ({ clients: [] })),
      ]);
      setTasks(tasksRes.tasks || []);
      setUsers(usersRes.users || []);
      setClients(clientsRes.clients || []);
    } catch (e) {
      toast.error(e.message || 'Failed to load department tasks');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  function userName(id) {
    return users.find(u => u.id === id)?.name || id || '-';
  }

  async function triggerReminders() {
    setCheckingReminders(true);
    try {
      const res = await call('department-tasks/check-reminders', { method: 'POST' });
      const count = res.remindersSentCount ?? res.sentCount ?? 0;
      if (count > 0) {
        toast.success(`Dispatched ${count} Telegram reminder(s) for upcoming department due dates!`);
        loadData();
      } else {
        toast.info('All automated reminders are already up to date for today. No new reminders needed.');
      }
    } catch (e) {
      toast.error(e.message || 'Failed to check reminders');
    } finally {
      setCheckingReminders(false);
    }
  }

  async function quickStatusChange(task, newStatus) {
    try {
      await call(`department-tasks/${task.id}`, {
        method: 'PUT',
        body: { status: newStatus },
      });
      toast.success(`Task marked as ${newStatus}`);
      loadData();
    } catch (e) {
      toast.error(e.message);
    }
  }

  async function deleteTask(id) {
    if (!confirm('Are you sure you want to delete this department task?')) return;
    try {
      await call(`department-tasks/${id}`, { method: 'DELETE' });
      toast.success('Department task deleted');
      loadData();
    } catch (e) {
      toast.error(e.message);
    }
  }

  // Filter logic
  const now = new Date();
  const todayStr = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const twoDaysLater = new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000 - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);

  const filteredTasks = tasks.filter(t => {
    // Search
    if (search) {
      const q = search.toLowerCase();
      const match =
        (t.title && t.title.toLowerCase().includes(q)) ||
        (t.clientName && t.clientName.toLowerCase().includes(q)) ||
        (t.noticeNo && t.noticeNo.toLowerCase().includes(q)) ||
        (t.officerName && t.officerName.toLowerCase().includes(q)) ||
        (t.wardOrCircle && t.wardOrCircle.toLowerCase().includes(q)) ||
        (t.department && t.department.toLowerCase().includes(q));
      if (!match) return false;
    }
    // Department
    if (deptFilter !== 'all' && t.department !== deptFilter) return false;
    // Status
    if (statusFilter !== 'all' && t.status !== statusFilter) return false;
    // Priority
    if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
    // Assignee
    if (assigneeFilter !== 'all') {
      const assignees = (t.assignees && t.assignees.length) ? t.assignees : (t.assignedTo ? [t.assignedTo] : []);
      if (!assignees.includes(assigneeFilter)) return false;
    }

    // Quick filter
    if (quickFilter === 'due_2_days') {
      if (t.status === 'Completed' || t.status === 'Closed / Order Passed') return false;
      const targetDate = t.dueDate ? t.dueDate.slice(0, 10) : (t.visitDate ? t.visitDate.slice(0, 10) : '');
      if (targetDate !== twoDaysLater && targetDate !== todayStr) return false;
    } else if (quickFilter === 'due_today') {
      if (t.status === 'Completed' || t.status === 'Closed / Order Passed') return false;
      const targetDate = t.dueDate ? t.dueDate.slice(0, 10) : (t.visitDate ? t.visitDate.slice(0, 10) : '');
      if (targetDate !== todayStr) return false;
    } else if (quickFilter === 'overdue') {
      if (t.status === 'Completed' || t.status === 'Closed / Order Passed') return false;
      const targetDate = t.dueDate ? t.dueDate.slice(0, 10) : (t.visitDate ? t.visitDate.slice(0, 10) : '');
      if (!targetDate || targetDate >= todayStr) return false;
    } else if (quickFilter === 'visits') {
      if (!t.visitDate) return false;
    } else if (quickFilter === 'completed') {
      if (t.status !== 'Completed' && t.status !== 'Closed / Order Passed') return false;
    }

    return true;
  });

  // Summary counts
  const totalCount = tasks.length;
  const pendingCount = tasks.filter(t => t.status !== 'Completed' && t.status !== 'Closed / Order Passed').length;
  const due2DaysCount = tasks.filter(t => {
    if (t.status === 'Completed' || t.status === 'Closed / Order Passed') return false;
    const targetDate = t.dueDate ? t.dueDate.slice(0, 10) : (t.visitDate ? t.visitDate.slice(0, 10) : '');
    return targetDate === twoDaysLater;
  }).length;
  const dueTodayCount = tasks.filter(t => {
    if (t.status === 'Completed' || t.status === 'Closed / Order Passed') return false;
    const targetDate = t.dueDate ? t.dueDate.slice(0, 10) : (t.visitDate ? t.visitDate.slice(0, 10) : '');
    return targetDate === todayStr;
  }).length;
  const overdueCount = tasks.filter(t => {
    if (t.status === 'Completed' || t.status === 'Closed / Order Passed') return false;
    const targetDate = t.dueDate ? t.dueDate.slice(0, 10) : (t.visitDate ? t.visitDate.slice(0, 10) : '');
    return targetDate && targetDate < todayStr;
  }).length;
  const visitsCount = tasks.filter(t => t.visitDate && t.status !== 'Completed' && t.status !== 'Closed / Order Passed').length;
  const completedCount = tasks.filter(t => t.status === 'Completed' || t.status === 'Closed / Order Passed').length;

  function doExportExcel() {
    if (!filteredTasks.length) {
      toast.error('No tasks to export with current filters');
      return;
    }
    const rows = filteredTasks.map(t => {
      const assignees = (t.assignees && t.assignees.length) ? t.assignees.map(userName).join(', ') : (t.assignedTo ? userName(t.assignedTo) : '-');
      return {
        'Matter / Notice Title': t.title,
        'Department': t.department || '-',
        'Matter Type': t.matterType || '-',
        'Notice / DIN No.': t.noticeNo || '-',
        'Client Name': t.clientName || '-',
        'Priority': t.priority || 'Medium',
        'Status': t.status || 'Pending',
        'Notice Date': t.noticeDate ? new Date(t.noticeDate).toLocaleDateString() : '-',
        'Reply Due Date': t.dueDate ? new Date(t.dueDate).toLocaleDateString() : '-',
        'Visit / Hearing Date': t.visitDate ? new Date(t.visitDate).toLocaleDateString() : '-',
        'Hearing Time': t.visitTime || '-',
        'Officer Name': t.officerName || '-',
        'Ward / Circle / Jurisdiction': t.wardOrCircle || '-',
        'Office Address': t.departmentAddress || '-',
        'Assigned Staff': assignees,
        'Telegram Reminders Enabled': t.remindersEnabled !== false ? 'Yes' : 'No',
        'Completed On': t.completedAt ? new Date(t.completedAt).toLocaleString() : '-',
        'Completed By': t.completedByName || '-',
        'Completion Remarks': t.completionRemarks || '-',
        'Created At': t.createdAt ? new Date(t.createdAt).toLocaleString() : '-',
        'Created By': t.createdByName || '-',
      };
    });
    exportToExcel(rows, `department_tasks_${new Date().toISOString().slice(0, 10)}.xlsx`);
    toast.success(`Exported ${rows.length} department tasks to Excel`);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2.5">
            <Landmark className="w-6 h-6 text-blue-600 dark:text-blue-400" />
            Department Assistance & Notice Tracker
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-2 flex-wrap">
            <span>Track statutory notices, assessment replies, physical hearings/visits.</span>
            <span className="inline-flex items-center gap-1 text-[11px] font-medium bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              Automated 2-Day & Due-Date Reminders Active
            </span>
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="outline"
            size="sm"
            onClick={triggerReminders}
            disabled={checkingReminders}
            className="border-blue-200 text-blue-700 dark:text-blue-300 hover:bg-blue-50"
            title="Automated daily at 9:00 AM IST & on loading tasks. Click here to trigger an immediate on-demand check."
          >
            {checkingReminders ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Bell className="w-4 h-4 mr-1.5 text-blue-600" />}
            {checkingReminders ? 'Checking...' : 'Run Reminder Check'}
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={doExportExcel}
            className="border-emerald-200 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50"
          >
            <FileSpreadsheet className="w-4 h-4 mr-1.5 text-emerald-600" />
            Export Excel
          </Button>

          <Button
            size="sm"
            onClick={() => { setEditingTask(null); setOpenForm(true); }}
            className="bg-blue-600 hover:bg-blue-700 text-white"
          >
            <Plus className="w-4 h-4 mr-1.5" />
            New Department Task
          </Button>
        </div>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <div
          onClick={() => { setQuickFilter('all'); setStatusFilter('all'); }}
          className={`p-3.5 rounded-xl border transition-all cursor-pointer ${
            quickFilter === 'all' && statusFilter === 'all'
              ? 'bg-blue-50 border-blue-300 dark:bg-blue-950/40 dark:border-blue-800 ring-2 ring-blue-500/20'
              : 'bg-white border-slate-200 dark:bg-slate-900 dark:border-slate-800 hover:border-slate-300'
          }`}
        >
          <div className="text-xs text-slate-500 flex items-center justify-between">
            <span>Total Matters</span>
            <Building className="w-3.5 h-3.5 text-blue-500" />
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1">{totalCount}</div>
          <div className="text-[11px] text-slate-400 mt-1">All departments</div>
        </div>

        <div
          onClick={() => { setQuickFilter('all'); setStatusFilter('Pending'); }}
          className={`p-3.5 rounded-xl border transition-all cursor-pointer ${
            statusFilter === 'Pending'
              ? 'bg-amber-50 border-amber-300 dark:bg-amber-950/40 dark:border-amber-800 ring-2 ring-amber-500/20'
              : 'bg-white border-slate-200 dark:bg-slate-900 dark:border-slate-800 hover:border-slate-300'
          }`}
        >
          <div className="text-xs text-slate-500 flex items-center justify-between">
            <span>Pending Replies</span>
            <Clock className="w-3.5 h-3.5 text-amber-500" />
          </div>
          <div className="text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1">{pendingCount}</div>
          <div className="text-[11px] text-slate-400 mt-1">Under drafting / process</div>
        </div>

        <div
          onClick={() => setQuickFilter('due_2_days')}
          className={`p-3.5 rounded-xl border transition-all cursor-pointer ${
            quickFilter === 'due_2_days'
              ? 'bg-indigo-50 border-indigo-300 dark:bg-indigo-950/40 dark:border-indigo-800 ring-2 ring-indigo-500/20'
              : 'bg-white border-slate-200 dark:bg-slate-900 dark:border-slate-800 hover:border-slate-300'
          }`}
        >
          <div className="text-xs text-slate-500 flex items-center justify-between">
            <span>⏰ Due in 2 Days</span>
            <Bell className="w-3.5 h-3.5 text-indigo-500" />
          </div>
          <div className="text-2xl font-bold text-indigo-600 dark:text-indigo-400 mt-1">{due2DaysCount}</div>
          <div className="text-[11px] text-indigo-600 font-medium mt-1">Telegram alert active</div>
        </div>

        <div
          onClick={() => setQuickFilter('due_today')}
          className={`p-3.5 rounded-xl border transition-all cursor-pointer ${
            quickFilter === 'due_today'
              ? 'bg-red-50 border-red-300 dark:bg-red-950/40 dark:border-red-800 ring-2 ring-red-500/20'
              : 'bg-white border-slate-200 dark:bg-slate-900 dark:border-slate-800 hover:border-slate-300'
          }`}
        >
          <div className="text-xs text-slate-500 flex items-center justify-between">
            <span>🚨 Due Today</span>
            <AlertTriangle className="w-3.5 h-3.5 text-red-500" />
          </div>
          <div className="text-2xl font-bold text-red-600 dark:text-red-400 mt-1">{dueTodayCount + overdueCount}</div>
          <div className="text-[11px] text-red-600 font-medium mt-1">{overdueCount} overdue</div>
        </div>

        <div
          onClick={() => setQuickFilter('visits')}
          className={`p-3.5 rounded-xl border transition-all cursor-pointer ${
            quickFilter === 'visits'
              ? 'bg-purple-50 border-purple-300 dark:bg-purple-950/40 dark:border-purple-800 ring-2 ring-purple-500/20'
              : 'bg-white border-slate-200 dark:bg-slate-900 dark:border-slate-800 hover:border-slate-300'
          }`}
        >
          <div className="text-xs text-slate-500 flex items-center justify-between">
            <span>Hearings / Visits</span>
            <MapPin className="w-3.5 h-3.5 text-purple-500" />
          </div>
          <div className="text-2xl font-bold text-purple-600 dark:text-purple-400 mt-1">{visitsCount}</div>
          <div className="text-[11px] text-slate-400 mt-1">Physical appearance</div>
        </div>

        <div
          onClick={() => setQuickFilter('completed')}
          className={`p-3.5 rounded-xl border transition-all cursor-pointer ${
            quickFilter === 'completed'
              ? 'bg-emerald-50 border-emerald-300 dark:bg-emerald-950/40 dark:border-emerald-800 ring-2 ring-emerald-500/20'
              : 'bg-white border-slate-200 dark:bg-slate-900 dark:border-slate-800 hover:border-slate-300'
          }`}
        >
          <div className="text-xs text-slate-500 flex items-center justify-between">
            <span>Completed</span>
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
          </div>
          <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">{completedCount}</div>
          <div className="text-[11px] text-slate-400 mt-1">Replies filed & closed</div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search by notice no., client name, officer, ward, DIN, or title..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="pl-9 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <Select value={deptFilter} onValueChange={setDeptFilter}>
                <SelectTrigger className="text-xs h-9">
                  <SelectValue placeholder="Department" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Departments</SelectItem>
                  {DEPARTMENT_LIST.map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}
                </SelectContent>
              </Select>

              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="text-xs h-9">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  {DEPT_STATUSES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>

              <Select value={priorityFilter} onValueChange={setPriorityFilter}>
                <SelectTrigger className="text-xs h-9">
                  <SelectValue placeholder="Priority" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Priorities</SelectItem>
                  <SelectItem value="Urgent">Urgent</SelectItem>
                  <SelectItem value="High">High</SelectItem>
                  <SelectItem value="Medium">Medium</SelectItem>
                  <SelectItem value="Low">Low</SelectItem>
                </SelectContent>
              </Select>

              <Select value={assigneeFilter} onValueChange={setAssigneeFilter}>
                <SelectTrigger className="text-xs h-9">
                  <SelectValue placeholder="Assigned Staff" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Assignees</SelectItem>
                  {users.map(u => <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Quick Filter Chips */}
          <div className="flex items-center gap-1.5 flex-wrap pt-1 border-t border-slate-100 dark:border-slate-800 text-xs">
            <span className="text-slate-400 font-medium mr-1">Quick View:</span>
            {[
              { key: 'all', label: 'All Matters' },
              { key: 'due_2_days', label: '⏰ Due in 2 Days (Telegram Alert)' },
              { key: 'due_today', label: '🚨 Due Today / Immediate' },
              { key: 'overdue', label: '⚠️ Overdue' },
              { key: 'visits', label: '🏛️ Hearings & Office Visits' },
              { key: 'completed', label: '✓ Completed Matters' },
            ].map(chip => (
              <button
                key={chip.key}
                type="button"
                onClick={() => setQuickFilter(chip.key)}
                className={`px-2.5 py-1 rounded-full text-xs font-medium transition ${
                  quickFilter === chip.key
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {chip.label}
              </button>
            ))}
            {(search || deptFilter !== 'all' || statusFilter !== 'all' || priorityFilter !== 'all' || assigneeFilter !== 'all' || quickFilter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setDeptFilter('all');
                  setStatusFilter('all');
                  setPriorityFilter('all');
                  setAssigneeFilter('all');
                  setQuickFilter('all');
                }}
                className="text-xs text-blue-600 hover:underline ml-auto font-medium"
              >
                Reset Filters
              </button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Task List / Table */}
      <Card>
        <CardHeader className="pb-2 flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base">Department Matters ({filteredTasks.length})</CardTitle>
            <CardDescription>Click any row to view full details, add comments, or mark completion.</CardDescription>
          </div>
        </CardHeader>
        <CardContent className="p-0 sm:p-4">
          {loading ? (
            <div className="text-center py-12 text-slate-500">
              <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-blue-600" />
              Loading department tasks...
            </div>
          ) : filteredTasks.length === 0 ? (
            <div className="text-center py-12 text-slate-500">
              <Landmark className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-700 mb-2" />
              <p className="font-semibold text-slate-700 dark:text-slate-300">No department tasks found</p>
              <p className="text-xs text-slate-400 mt-1">Try changing your filters or add a new department notice.</p>
              <Button
                size="sm"
                onClick={() => { setEditingTask(null); setOpenForm(true); }}
                className="mt-4 bg-blue-600 hover:bg-blue-700 text-white"
              >
                <Plus className="w-4 h-4 mr-1" /> Add Notice / Matter
              </Button>
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Matter & Client</TableHead>
                      <TableHead>Department</TableHead>
                      <TableHead>Matter Type</TableHead>
                      <TableHead>Reply Due Date</TableHead>
                      <TableHead>Visit / Hearing</TableHead>
                      <TableHead>Assigned Staff</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredTasks.map(t => {
                      const isDueToday = t.dueDate && t.dueDate.slice(0, 10) === todayStr;
                      const isDueInTwoDays = t.dueDate && t.dueDate.slice(0, 10) === twoDaysLater;
                      const isOverdue = t.dueDate && t.status !== 'Completed' && t.status !== 'Closed / Order Passed' && t.dueDate.slice(0, 10) < todayStr;
                      const isVisitToday = t.visitDate && t.visitDate.slice(0, 10) === todayStr;

                      return (
                        <TableRow
                          key={t.id}
                          className={`hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer ${
                            isOverdue
                              ? 'bg-red-50/40 dark:bg-red-950/20'
                              : isDueToday || isVisitToday
                              ? 'bg-amber-50/40 dark:bg-amber-950/20'
                              : isDueInTwoDays
                              ? 'bg-blue-50/30 dark:bg-blue-950/20'
                              : ''
                          }`}
                          onClick={() => setDetailTask(t)}
                        >
                          <TableCell>
                            <div className="font-semibold text-blue-700 dark:text-blue-400 hover:underline">
                              {t.title}
                            </div>
                            <div className="text-xs text-slate-500 flex items-center gap-2 mt-0.5">
                              {t.clientName && <span>Client: <strong>{t.clientName}</strong></span>}
                              {t.noticeNo && <span>• DIN/Notice: <code className="text-slate-600 dark:text-slate-300">{t.noticeNo}</code></span>}
                            </div>
                            {t.wardOrCircle && (
                              <div className="text-[11px] text-slate-400 mt-0.5">
                                {t.officerName ? `${t.officerName} (${t.wardOrCircle})` : t.wardOrCircle}
                              </div>
                            )}
                          </TableCell>

                          <TableCell>
                            <span className={`inline-block text-[11px] px-2 py-0.5 rounded-full font-semibold border ${getDeptBadgeColor(t.department)}`}>
                              {t.department || 'Department'}
                            </span>
                          </TableCell>

                          <TableCell>
                            <Badge variant="outline" className="text-xs">{t.matterType || 'Notice'}</Badge>
                          </TableCell>

                          <TableCell>
                            {t.dueDate ? (
                              <div>
                                <div className={`text-xs font-semibold ${isOverdue ? 'text-red-600' : isDueToday ? 'text-red-600' : isDueInTwoDays ? 'text-indigo-600' : 'text-slate-800 dark:text-slate-200'}`}>
                                  {new Date(t.dueDate).toLocaleDateString()}
                                </div>
                                {isOverdue && <span className="text-[10px] font-bold text-red-600">OVERDUE</span>}
                                {isDueToday && <span className="text-[10px] font-bold text-red-600">DUE TODAY</span>}
                                {isDueInTwoDays && <span className="text-[10px] font-bold text-indigo-600">⏰ DUE IN 2 DAYS</span>}
                              </div>
                            ) : (
                              <span className="text-xs text-slate-400">-</span>
                            )}
                          </TableCell>

                          <TableCell>
                            {t.visitDate ? (
                              <div className="text-xs">
                                <div className="font-semibold text-purple-700 dark:text-purple-400 flex items-center gap-1">
                                  <MapPin className="w-3 h-3" />
                                  {new Date(t.visitDate).toLocaleDateString()}
                                </div>
                                {t.visitTime && <div className="text-[11px] text-slate-500">{t.visitTime}</div>}
                                {isVisitToday && <span className="text-[10px] font-bold text-purple-600">VISIT TODAY</span>}
                              </div>
                            ) : (
                              <span className="text-xs text-slate-400">None</span>
                            )}
                          </TableCell>

                          <TableCell className="text-xs">
                            {(() => {
                              const ids = (t.assignees && t.assignees.length) ? t.assignees : (t.assignedTo ? [t.assignedTo] : []);
                              if (!ids.length) return '-';
                              const names = ids.map(userName);
                              if (names.length === 1) return names[0];
                              return (
                                <span title={names.join(', ')}>
                                  {names[0]} <Badge variant="outline" className="ml-1 text-[10px]">+{names.length - 1}</Badge>
                                </span>
                              );
                            })()}
                          </TableCell>

                          <TableCell>
                            <StatusBadge status={t.status || 'Pending'} />
                            {t.completedAt && (
                              <div className="text-[10px] text-emerald-700 dark:text-emerald-400 mt-0.5" title={`Completed on ${new Date(t.completedAt).toLocaleString()}${t.completedByName ? ' by ' + t.completedByName : ''}`}>
                                ✓ {new Date(t.completedAt).toLocaleDateString()}
                              </div>
                            )}
                          </TableCell>

                          <TableCell className="text-right">
                            <div className="flex gap-1 justify-end items-center" onClick={e => e.stopPropagation()}>
                              {t.status !== 'Completed' && t.status !== 'Closed / Order Passed' && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => quickStatusChange(t, 'Completed')}
                                  title="Mark as Completed"
                                  className="text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 h-8 w-8 p-0"
                                >
                                  <CheckCircle2 className="w-4 h-4" />
                                </Button>
                              )}
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => setDetailTask(t)}
                                title="View Details & Comments"
                                className="h-8 w-8 p-0"
                              >
                                <Eye className="w-4 h-4 text-slate-600" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => { setEditingTask(t); setOpenForm(true); }}
                                title="Edit Matter"
                                className="h-8 w-8 p-0"
                              >
                                <Edit className="w-4 h-4" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => deleteTask(t.id)}
                                title="Delete Matter"
                                className="text-red-500 hover:text-red-600 hover:bg-red-50 h-8 w-8 p-0"
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile Cards */}
              <div className="block md:hidden divide-y divide-slate-200 dark:divide-slate-800">
                {filteredTasks.map(t => (
                  <div
                    key={t.id}
                    className="p-4 space-y-2 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40"
                    onClick={() => setDetailTask(t)}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-semibold text-sm text-blue-700 dark:text-blue-400">
                        {t.title}
                      </div>
                      <StatusBadge status={t.status || 'Pending'} />
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className={`text-[11px] px-2 py-0.5 rounded-full font-semibold border ${getDeptBadgeColor(t.department)}`}>
                        {t.department || 'Department'}
                      </span>
                      <Badge variant="outline" className="text-[11px]">{t.matterType || 'Notice'}</Badge>
                      <PriorityBadge priority={t.priority || 'Medium'} />
                    </div>

                    {t.clientName && (
                      <div className="text-xs text-slate-600 dark:text-slate-300">
                        Client: <strong>{t.clientName}</strong>
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2 text-xs pt-1">
                      <div>
                        <span className="text-slate-400">Reply Due:</span>{' '}
                        <span className="font-semibold">{t.dueDate ? new Date(t.dueDate).toLocaleDateString() : '-'}</span>
                      </div>
                      <div>
                        <span className="text-slate-400">Visit / Hearing:</span>{' '}
                        <span className="font-semibold">{t.visitDate ? new Date(t.visitDate).toLocaleDateString() : '-'}</span>
                      </div>
                    </div>

                    {t.completedAt && (
                      <div className="text-[11px] text-emerald-700 font-medium">
                        ✓ Completed on {new Date(t.completedAt).toLocaleDateString()} {t.completedByName ? `by ${t.completedByName}` : ''}
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-2 border-t text-xs text-slate-500" onClick={e => e.stopPropagation()}>
                      <div>Assigned: {(t.assignees && t.assignees.length) ? t.assignees.map(userName).join(', ') : userName(t.assignedTo)}</div>
                      <div className="flex gap-1">
                        <Button size="sm" variant="ghost" onClick={() => { setEditingTask(t); setOpenForm(true); }}>Edit</Button>
                        <Button size="sm" variant="ghost" onClick={() => deleteTask(t.id)} className="text-red-500">Delete</Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Form Modal */}
      {openForm && (
        <DepartmentTaskForm
          initial={editingTask}
          users={users}
          clients={clients}
          currentUser={user}
          onClose={() => setOpenForm(false)}
          onSaved={() => { setOpenForm(false); loadData(); }}
        />
      )}

      {/* Detail Modal */}
      {detailTask && (
        <DepartmentTaskDetail
          task={detailTask}
          users={users}
          currentUser={user}
          onClose={() => setDetailTask(null)}
          onChanged={async () => {
            const res = await call(`department-tasks?id=${detailTask.id}`);
            if (res.task) setDetailTask(res.task);
            loadData();
          }}
        />
      )}
    </div>
  );
}

function DepartmentTaskForm({ initial, users, clients, currentUser, onClose, onSaved }) {
  const { call } = useApi();
  const [saving, setSaving] = useState(false);

  const [f, setF] = useState({
    id: initial?.id || '',
    title: initial?.title || '',
    description: initial?.description || '',
    department: initial?.department || 'Income Tax',
    matterType: initial?.matterType || 'Notice Reply',
    noticeNo: initial?.noticeNo || '',
    noticeDate: initial?.noticeDate ? initial.noticeDate.slice(0, 10) : '',
    dueDate: initial?.dueDate ? initial.dueDate.slice(0, 10) : '',
    visitDate: initial?.visitDate ? initial.visitDate.slice(0, 10) : '',
    visitTime: initial?.visitTime || '',
    officerName: initial?.officerName || '',
    wardOrCircle: initial?.wardOrCircle || '',
    departmentAddress: initial?.departmentAddress || '',
    clientId: initial?.clientId || '',
    clientName: initial?.clientName || '',
    assignedTo: initial?.assignedTo || currentUser?.id || '',
    assignees: initial?.assignees || (initial?.assignedTo ? [initial.assignedTo] : [currentUser?.id]),
    priority: initial?.priority || 'Medium',
    status: initial?.status || 'Pending',
    remindersEnabled: initial?.remindersEnabled !== false,
  });

  function handleClientSelect(clientId) {
    if (clientId === 'custom') {
      setF(prev => ({ ...prev, clientId: '', clientName: '' }));
      return;
    }
    const c = clients.find(cl => cl.id === clientId);
    setF(prev => ({
      ...prev,
      clientId: clientId,
      clientName: c?.name || prev.clientName,
    }));
  }

  function toggleAssignee(userId) {
    setF(prev => {
      const current = prev.assignees || [];
      const updated = current.includes(userId)
        ? current.filter(id => id !== userId)
        : [...current, userId];
      return {
        ...prev,
        assignees: updated,
        assignedTo: updated[0] || '',
      };
    });
  }

  function selectMyselfOnly() {
    setF(prev => ({
      ...prev,
      assignees: [currentUser?.id],
      assignedTo: currentUser?.id,
    }));
  }

  function selectAllStaff() {
    setF(prev => ({
      ...prev,
      assignees: users.map(u => u.id),
      assignedTo: users[0]?.id || currentUser?.id,
    }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!f.title.trim()) {
      toast.error('Please enter a matter title or description');
      return;
    }
    setSaving(true);
    try {
      if (f.id) {
        await call(`department-tasks/${f.id}`, {
          method: 'PUT',
          body: f,
        });
        toast.success('Department matter updated successfully');
      } else {
        await call('department-tasks', {
          method: 'POST',
          body: f,
        });
        toast.success('Department matter created with Telegram reminders enabled');
      }
      onSaved();
    } catch (err) {
      toast.error(err.message || 'Failed to save department task');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-3xl w-[95vw] max-h-[90vh] overflow-y-auto p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <Landmark className="w-5 h-5 text-blue-600" />
            {f.id ? 'Edit Department Matter / Notice' : 'New Department Task / Notice'}
          </DialogTitle>
          <DialogDescription>
            Record statutory notices, reply deadlines, hearing dates, and dispatch automated Telegram reminders.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          {/* Title & Client */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5 sm:col-span-2">
              <Label className="text-xs font-semibold">Matter / Notice Title *</Label>
              <Input
                placeholder="e.g. Income Tax 148A Notice Reply / Scrutiny Assessment AY 2024-25"
                value={f.title}
                onChange={e => setF({ ...f, title: e.target.value })}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Department *</Label>
              <Select value={f.department} onValueChange={v => setF({ ...f, department: v })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DEPARTMENT_LIST.map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Matter Type</Label>
              <Select value={f.matterType} onValueChange={v => setF({ ...f, matterType: v })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MATTER_TYPES.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Notice & DIN info */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-lg border bg-slate-50/70 dark:bg-slate-900/50">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Notice / DIN / Order No.</Label>
              <Input
                placeholder="e.g. ITBA/AST/S/148A/2024/..."
                value={f.noticeNo}
                onChange={e => setF({ ...f, noticeNo: e.target.value })}
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Notice Issued Date</Label>
              <Input
                type="date"
                value={f.noticeDate}
                onChange={e => setF({ ...f, noticeDate: e.target.value })}
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-red-600 dark:text-red-400">
                Reply Due Date (Statutory Deadline) *
              </Label>
              <Input
                type="date"
                value={f.dueDate}
                onChange={e => setF({ ...f, dueDate: e.target.value })}
              />
            </div>
          </div>

          {/* Hearing & Visit Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-lg border border-purple-200 dark:border-purple-900/60 bg-purple-50/30 dark:bg-purple-950/20">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-purple-900 dark:text-purple-300 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5" /> Physical Visit / Hearing Date (if applicable)
              </Label>
              <Input
                type="date"
                value={f.visitDate}
                onChange={e => setF({ ...f, visitDate: e.target.value })}
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-purple-900 dark:text-purple-300">
                Hearing / Visit Time
              </Label>
              <Input
                placeholder="e.g. 11:30 AM or 02:00 PM"
                value={f.visitTime}
                onChange={e => setF({ ...f, visitTime: e.target.value })}
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Assessing Officer / Inspector Name</Label>
              <Input
                placeholder="e.g. Shri R. K. Sharma (ITO Ward 3(1))"
                value={f.officerName}
                onChange={e => setF({ ...f, officerName: e.target.value })}
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Ward / Circle / Jurisdiction</Label>
              <Input
                placeholder="e.g. Circle 7(1), Civic Centre, New Delhi"
                value={f.wardOrCircle}
                onChange={e => setF({ ...f, wardOrCircle: e.target.value })}
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label className="text-xs font-semibold">Department Building / Office Address</Label>
              <Input
                placeholder="e.g. Room 402, Aayakar Bhawan, Vaishali Nagar..."
                value={f.departmentAddress}
                onChange={e => setF({ ...f, departmentAddress: e.target.value })}
              />
            </div>
          </div>

          {/* Client & Priority */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Select Client</Label>
              <Select value={f.clientId || 'custom'} onValueChange={handleClientSelect}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose client..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="custom">-- Custom Client Name --</SelectItem>
                  {clients.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Client Name</Label>
              <Input
                placeholder="Client / Company Name"
                value={f.clientName}
                onChange={e => setF({ ...f, clientName: e.target.value })}
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Priority</Label>
              <Select value={f.priority} onValueChange={v => setF({ ...f, priority: v })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Urgent">Urgent (High Penalty/Immediate)</SelectItem>
                  <SelectItem value="High">High</SelectItem>
                  <SelectItem value="Medium">Medium</SelectItem>
                  <SelectItem value="Low">Low</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Staff Assignees */}
          <div className="space-y-2 p-3.5 rounded-lg border bg-slate-50/80 dark:bg-slate-900/50">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <Label className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <UserCheck className="w-4 h-4 text-blue-600" /> Assigned Staff / Team Members
                </Label>
                <p className="text-[11px] text-slate-500">
                  Assign one or multiple team members to handle drafting, appearances, and submissions.
                </p>
              </div>
              <div className="flex gap-2 text-xs">
                <button type="button" onClick={selectMyselfOnly} className="text-blue-600 hover:underline">Myself only</button>
                <span className="text-slate-300">|</span>
                <button type="button" onClick={selectAllStaff} className="text-blue-600 hover:underline">Select all</button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 max-h-36 overflow-y-auto">
              {users.map(u => {
                const isAssigned = (f.assignees || []).includes(u.id);
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => toggleAssignee(u.id)}
                    className={`p-2 rounded-md border text-left text-xs flex items-center justify-between transition ${
                      isAssigned
                        ? 'bg-blue-100/70 border-blue-300 text-blue-900 font-semibold dark:bg-blue-950/80 dark:text-blue-200 dark:border-blue-700'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100 dark:bg-slate-900 dark:border-slate-800 dark:text-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <div className={`w-3.5 h-3.5 rounded flex items-center justify-center text-[10px] ${
                        isAssigned ? 'bg-blue-600 text-white' : 'border border-slate-300 bg-white'
                      }`}>
                        {isAssigned && '✓'}
                      </div>
                      <span className="truncate">{u.name}</span>
                    </div>
                    <span className="text-[10px] text-slate-400 capitalize">{u.role}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Telegram Reminder Info Box */}
          <div className="rounded-lg border border-indigo-200 bg-indigo-50/50 dark:bg-indigo-950/30 p-3 flex items-start gap-3">
            <Bell className="w-4 h-4 text-indigo-600 mt-0.5 shrink-0" />
            <div className="text-xs text-indigo-950 dark:text-indigo-200">
              <strong>Automated 2-Day & Due-Date Telegram Reminders:</strong>
              <p className="text-[11px] text-indigo-800 dark:text-indigo-300 mt-0.5">
                The system will automatically notify assigned staff on Telegram exactly 2 days prior to the due date, and again on the due date morning so notice replies or visits are never missed.
              </p>
            </div>
          </div>

          {/* Description / Instructions */}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Matter Description / Issues Raised / Action Items</Label>
            <Textarea
              placeholder="Specify the key additions/disallowances in the notice, documents to collect from client, arguments to make..."
              rows={3}
              value={f.description}
              onChange={e => setF({ ...f, description: e.target.value })}
            />
          </div>

          <DialogFooter className="pt-2 border-t">
            <Button type="button" variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
            <Button type="submit" disabled={saving} className="bg-blue-600 hover:bg-blue-700 text-white">
              {saving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              {saving ? 'Saving...' : f.id ? 'Update Matter' : 'Create Department Matter'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DepartmentTaskDetail({ task, users, currentUser, onClose, onChanged }) {
  const { call } = useApi();
  const [comment, setComment] = useState('');
  const [addingComment, setAddingComment] = useState(false);
  const [completingOpen, setCompletingOpen] = useState(false);
  const [completionRemarks, setCompletionRemarks] = useState('');
  const [savingStatus, setSavingStatus] = useState(false);

  function userName(id) { return users.find(u => u.id === id)?.name || id || '-'; }

  async function addComment() {
    if (!comment.trim()) return;
    setAddingComment(true);
    try {
      const existing = task.comments || [];
      const newComment = {
        id: `c_${Date.now()}`,
        text: comment.trim(),
        by: currentUser?.name || 'Staff',
        byId: currentUser?.id,
        at: new Date().toISOString(),
      };
      await call(`department-tasks?id=${task.id}`, {
        method: 'PUT',
        body: { comments: [...existing, newComment] },
      });
      toast.success('Comment added');
      setComment('');
      onChanged();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setAddingComment(false);
    }
  }

  async function updateStatus(newStatus) {
    if (newStatus === 'Completed' || newStatus === 'Closed / Order Passed') {
      setCompletingOpen(true);
      return;
    }
    setSavingStatus(true);
    try {
      await call(`department-tasks?id=${task.id}`, {
        method: 'PUT',
        body: { status: newStatus },
      });
      toast.success(`Status updated to ${newStatus}`);
      onChanged();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setSavingStatus(false);
    }
  }

  async function handleMarkComplete() {
    setSavingStatus(true);
    try {
      await call(`department-tasks?id=${task.id}`, {
        method: 'PUT',
        body: {
          status: 'Completed',
          completionRemarks: completionRemarks.trim(),
        },
      });
      toast.success('Department matter marked as Completed with timestamps!');
      setCompletingOpen(false);
      onChanged();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setSavingStatus(false);
    }
  }

  const assignees = (task.assignees && task.assignees.length) ? task.assignees.map(userName).join(', ') : userName(task.assignedTo);

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-3xl w-[95vw] max-h-[90vh] overflow-y-auto p-4 sm:p-6 space-y-4">
        <DialogHeader>
          <div className="flex items-center gap-2 flex-wrap">
            <span className={`text-xs px-2.5 py-0.5 rounded-full font-semibold border ${getDeptBadgeColor(task.department)}`}>
              {task.department || 'Department'}
            </span>
            <Badge variant="outline">{task.matterType || 'Notice'}</Badge>
            <PriorityBadge priority={task.priority || 'Medium'} />
            <StatusBadge status={task.status || 'Pending'} />
          </div>
          <DialogTitle className="text-lg mt-1 text-slate-900 dark:text-slate-100">
            {task.title}
          </DialogTitle>
          <DialogDescription>{task.description || 'No description provided.'}</DialogDescription>
        </DialogHeader>

        {/* Info Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm p-4 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800">
          <Info label="Client Name" value={task.clientName || '-'} />
          <Info label="Notice / DIN No." value={task.noticeNo || '-'} />
          <Info label="Notice Issued Date" value={task.noticeDate ? new Date(task.noticeDate).toLocaleDateString() : '-'} />
          <Info label="Reply Due Date" value={task.dueDate ? new Date(task.dueDate).toLocaleDateString() : '-'} />
          <Info label="Hearing / Visit Date" value={task.visitDate ? `${new Date(task.visitDate).toLocaleDateString()} ${task.visitTime || ''}` : 'None'} />
          <Info label="Assigned Staff" value={assignees} />
          <Info label="Officer / Authority" value={task.officerName || '-'} />
          <Info label="Ward / Circle" value={task.wardOrCircle || '-'} />
          {task.departmentAddress && <Info label="Office Address" value={task.departmentAddress} />}
          <Info label="Created On" value={`${new Date(task.createdAt).toLocaleString()}${task.createdByName ? ' by ' + task.createdByName : ''}`} />

          {task.completedAt && (
            <div className="sm:col-span-2 p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200">
              <div className="font-semibold text-xs flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                Completed on {new Date(task.completedAt).toLocaleString()} {task.completedByName ? `by ${task.completedByName}` : ''}
              </div>
              {task.completionRemarks && (
                <div className="text-xs text-emerald-800 dark:text-emerald-300 mt-1">
                  <strong>Closing Remarks:</strong> {task.completionRemarks}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Completion Confirmation Dialog */}
        {completingOpen && (
          <div className="p-4 rounded-xl border border-emerald-300 bg-emerald-50/70 dark:bg-emerald-950/40 space-y-3">
            <div className="font-semibold text-emerald-900 dark:text-emerald-200 text-sm flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Mark Department Matter as Completed
            </div>
            <p className="text-xs text-emerald-800 dark:text-emerald-300">
              This will record the exact timestamp ({new Date().toLocaleDateString()}) and your username for efficiency analysis.
            </p>
            <div className="space-y-1">
              <Label className="text-xs font-semibold text-emerald-900 dark:text-emerald-200">Closing Remarks / Acknowledgement No. (optional)</Label>
              <Textarea
                placeholder="e.g. Reply successfully uploaded on ITBA portal with Ack No 19283..."
                rows={2}
                value={completionRemarks}
                onChange={e => setCompletionRemarks(e.target.value)}
                className="text-xs bg-white"
              />
            </div>
            <div className="flex gap-2 justify-end">
              <Button type="button" size="sm" variant="outline" onClick={() => setCompletingOpen(false)}>Cancel</Button>
              <Button type="button" size="sm" onClick={handleMarkComplete} disabled={savingStatus} className="bg-emerald-600 hover:bg-emerald-700 text-white">
                {savingStatus ? 'Saving...' : 'Confirm Completed'}
              </Button>
            </div>
          </div>
        )}

        {/* Status Change Buttons */}
        <div className="space-y-1.5">
          <div className="text-xs font-semibold text-slate-600 dark:text-slate-400">Update Matter Status:</div>
          <div className="flex gap-2 flex-wrap">
            {DEPT_STATUSES.map(s => (
              <Button
                key={s}
                size="sm"
                variant={task.status === s ? 'default' : 'outline'}
                onClick={() => updateStatus(s)}
                disabled={savingStatus}
                className="text-xs h-8"
              >
                {s}
              </Button>
            ))}
          </div>
        </div>

        <Separator />

        {/* Comments & Activity Stream */}
        <div className="space-y-2">
          <div className="font-semibold text-sm flex items-center justify-between">
            <span>Comments & Proceeding Notes</span>
            <span className="text-xs text-slate-400 font-normal">{(task.comments || []).length} note(s)</span>
          </div>

          <ScrollArea className="h-36 border rounded-md p-3 bg-white dark:bg-slate-900">
            {(task.comments || []).length === 0 && (
              <div className="text-xs text-slate-400 text-center py-6">No discussion or notes recorded yet.</div>
            )}
            {(task.comments || []).map(c => (
              <div key={c.id} className="text-xs border-b border-slate-100 dark:border-slate-800 pb-2 mb-2 last:border-0">
                <div className="text-slate-800 dark:text-slate-200">{c.text}</div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  {c.by} • {new Date(c.at).toLocaleString()}
                </div>
              </div>
            ))}
          </ScrollArea>

          <div className="flex gap-2">
            <Input
              value={comment}
              onChange={e => setComment(e.target.value)}
              placeholder="Add hearing notes, submission acknowledgement number, or internal note..."
              className="text-xs"
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); addComment(); } }}
            />
            <Button size="sm" onClick={addComment} disabled={addingComment || !comment.trim()}>
              {addingComment ? 'Adding...' : 'Add Note'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}


export default App;
