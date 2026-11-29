
import React, { useState, useMemo } from 'react';
import FinanceOverview from './FinanceOverview';
import { useDialogAccessibility } from '../src/lib/use-dialog-accessibility';
import { ClientPageHeader } from './shared/ClientPageHeader';
import MpesaPaymentDialog from './MpesaPaymentDialog';
import { 
  Filter, Download, TrendingUp, TrendingDown, 
  Search, Wallet, Calendar, PieChart as PieIcon,
  Tag, Plus, X, Settings2, Smartphone, Repeat, 
  BarChart3, AlertCircle, Save, CheckCircle2,
  Loader2, Landmark, History, Search as SearchIcon,
  Banknote, MoreHorizontal, Edit2, Trash2, Eye,
  ArrowDownRight, Receipt,
  Printer, ShieldCheck, CreditCard
} from 'lucide-react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell,
  PieChart, Pie, Legend, AreaChart, Area
} from 'recharts';
import { Transaction, Member, Budget, RecurringExpense, UserRole, TransactionType } from '../types';

interface FinanceReportingProps {
  transactions: Transaction[];
  members: Member[];
  onAddTransaction: (trx: Transaction) => void;
  onUpdateTransaction: (trx: Transaction) => void;
  onDeleteTransaction: (id: string) => void;
  budgets: Budget[];
  onSetBudget: (budget: Budget) => void;
  recurringExpenses: RecurringExpense[];
  onAddRecurring: (expense: RecurringExpense) => void;
  currentUserRole: UserRole;
  churchId: string;
}

const FinanceReporting: React.FC<FinanceReportingProps> = ({ 
  transactions, 
  members, 
  onAddTransaction,
  onUpdateTransaction,
  onDeleteTransaction,
  budgets,
  onSetBudget,
  recurringExpenses,
  onAddRecurring,
  currentUserRole,
  churchId
}) => {
  const [filterType, setFilterType] = useState('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;
  const [showFormModal, setShowFormModal] = useState<Transaction | 'NEW_INCOME' | 'NEW_EXPENSE' | null>(null);
  const [viewingTransaction, setViewingTransaction] = useState<Transaction | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [openActionId, setOpenActionId] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null);
  const [showBudgetModal, setShowBudgetModal] = useState(false);
  const [showRecurringModal, setShowRecurringModal] = useState(false);
  const transactionDetailDialogRef = useDialogAccessibility(Boolean(viewingTransaction), () => setViewingTransaction(null));
  const transactionFormDialogRef = useDialogAccessibility(Boolean(showFormModal), () => setShowFormModal(null));
  const budgetDialogRef = useDialogAccessibility(showBudgetModal, () => setShowBudgetModal(false));
  const recurringDialogRef = useDialogAccessibility(showRecurringModal, () => setShowRecurringModal(false));
  const deleteTransactionDialogRef = useDialogAccessibility(Boolean(showDeleteConfirm), () => setShowDeleteConfirm(null));
  const [budgetForm, setBudgetForm] = useState<Budget>({ id: '', category: '', amount: 0, spent: 0, month: new Date().toISOString().slice(0, 7) });
  const [recurringForm, setRecurringForm] = useState<RecurringExpense>({ id: '', category: '', amount: 0, frequency: 'Monthly', nextDate: new Date().toISOString().split('T')[0] });

  // Form State
  const [formData, setFormData] = useState<Partial<Transaction>>({
    type: 'Tithe',
    paymentMethod: 'Cash',
    date: new Date().toISOString().split('T')[0],
    amount: 0,
    memberName: '',
    category: 'Income'
  });

  const filtered = useMemo(() => {
    return transactions.filter(t => {
      const matchesType = filterType === 'All'
        || (filterType === 'Expense' ? t.category === 'Expense' : t.type === filterType);
      const query = searchTerm.trim().toLowerCase();
      const matchesSearch = !query ||
        (t.memberName || '').toLowerCase().includes(query) ||
        (t.reference || '').toLowerCase().includes(query) ||
        (t.type || '').toLowerCase().includes(query) ||
        (t.notes || '').toLowerCase().includes(query);
      return matchesType && matchesSearch;
    }).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [transactions, filterType, searchTerm]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginatedTransactions = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const totalIncome = transactions.filter(t => t.category === 'Income').reduce((sum, t) => sum + t.amount, 0);
  const totalExpenses = transactions.filter(t => t.category === 'Expense').reduce((sum, t) => sum + t.amount, 0);

  const incomeByType = useMemo(() => {
    const incomeTxns = transactions.filter(t => t.category === 'Income');
    const total = incomeTxns.reduce((s, t) => s + t.amount, 0) || 1;
    const groups: Record<string, number> = {};
    incomeTxns.forEach(t => { groups[t.type] = (groups[t.type] || 0) + t.amount; });
    return Object.entries(groups).map(([label, val]) => ({ label, pct: val / total, amount: val }));
  }, [transactions]);

  const handleSetBudgetAction = async () => {
    setSaveError('');
    const monthIsValid = /^\d{4}-(0[1-9]|1[0-2])$/.test(budgetForm.month);
    if (!budgetForm.category.trim() || !Number.isFinite(budgetForm.amount) || budgetForm.amount <= 0
      || !Number.isFinite(budgetForm.spent) || budgetForm.spent < 0 || !monthIsValid) {
      setSaveError('Enter a category, a positive budget, a valid spent amount and a month in YYYY-MM format.');
      return;
    }

    setIsProcessing(true);
    try {
      await onSetBudget({ ...budgetForm, category: budgetForm.category.trim(), id: budgetForm.id || `budget-${crypto.randomUUID()}` });
      setShowBudgetModal(false);
      setBudgetForm({ id: '', category: '', amount: 0, spent: 0, month: new Date().toISOString().slice(0, 7) });
    } catch (error) {
      console.error('Unable to save budget:', error);
      setSaveError('Budget was not saved. Your entries have been kept. Check your connection and permissions, then try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleAddRecurringAction = async () => {
    setSaveError('');
    if (!recurringForm.category.trim() || !Number.isFinite(recurringForm.amount) || recurringForm.amount <= 0
      || !recurringForm.nextDate) {
      setSaveError('Enter a category, a positive amount and a valid next due date.');
      return;
    }

    setIsProcessing(true);
    try {
      await onAddRecurring({ ...recurringForm, category: recurringForm.category.trim(), id: recurringForm.id || `recur-${crypto.randomUUID()}` });
      setShowRecurringModal(false);
      setRecurringForm({ id: '', category: '', amount: 0, frequency: 'Monthly', nextDate: new Date().toISOString().split('T')[0] });
    } catch (error) {
      console.error('Unable to save recurring expense:', error);
      setSaveError('Recurring expense was not saved. Your entries have been kept. Check your connection and permissions, then try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleExportCSV = () => {
    const escapeCsv = (value: unknown) => {
      const text = String(value ?? '');
      return /[",\r\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
    };
    const headers = ["ID","Date","Reference","Payer/Recipient","Category","Type","Method","Source","Amount"].join(",") + "\r\n";
    const rows = filtered.map(t =>
      [t.id, t.date, t.reference, t.memberName, t.category, t.type, t.paymentMethod, t.source, t.amount].map(escapeCsv).join(",")
    ).join("\r\n");
    const blob = new Blob([headers + rows], { type: 'text/csv;charset=utf-8;' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `transactions_export_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const handleOpenForm = (mode: 'NEW_INCOME' | 'NEW_EXPENSE' | Transaction) => {
    if (typeof mode === 'string') {
      setFormData({
        type: mode === 'NEW_INCOME' ? 'Tithe' : 'Salary',
        paymentMethod: mode === 'NEW_INCOME' ? 'M-Pesa' : 'Bank Transfer',
        date: new Date().toISOString().split('T')[0],
        amount: 0,
        memberName: '',
        category: mode === 'NEW_INCOME' ? 'Income' : 'Expense',
        reference: mode === 'NEW_INCOME' ? '' : `EXP-${crypto.randomUUID().slice(0, 6).toUpperCase()}`
      });
      setShowFormModal(mode);
    } else {
      setFormData(mode);
      setShowFormModal(mode);
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsProcessing(true);
    setSaveError('');
    try {
      if (typeof showFormModal !== 'string' && showFormModal) {
        await onUpdateTransaction({ ...showFormModal, ...formData } as Transaction);
      } else {
        const newTrx: Transaction = {
          ...formData as Transaction,
          id: crypto.randomUUID(),
          source: 'MANUAL',
          reference: formData.paymentMethod === 'Cash' && !formData.reference
            ? 'CSH-' + crypto.randomUUID().slice(0, 6).toUpperCase()
            : formData.reference || 'REF-' + crypto.randomUUID().slice(0, 6).toUpperCase()
        };
        await onAddTransaction(newTrx);
      }
      setShowFormModal(null);
    } catch (error) {
      console.error('Unable to save transaction:', error);
      setSaveError('Transaction was not saved. Your entries have been kept. Check your connection and permissions, then try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="imani-page imani-page--finance space-y-6 pb-10">
      <ClientPageHeader
        title="Finance"
        subtitle="Income, expenses, giving and payment reconciliation."
        actions={
          <>
            {[UserRole.ADMIN, UserRole.TREASURER, UserRole.SUPER_ADMIN].includes(currentUserRole) && <MpesaPaymentDialog churchId={churchId} />}
            {currentUserRole !== UserRole.MEMBER && (
              <>
                <button 
                  onClick={() => handleOpenForm('NEW_EXPENSE')}
                  className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
                >
                  <TrendingDown size={18} /> Record Expense
                </button>
                <button 
                  onClick={() => handleOpenForm('NEW_INCOME')}
                  className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-slate-800"
                >
                  <Plus size={18} /> Record Income
                </button>
              </>
            )}
          </>
        }
      />

      <FinanceOverview transactions={transactions} budgets={budgets} />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-8">
          <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3 sm:flex-row sm:items-center sm:gap-3">
            <div className="relative flex-1 w-full">
              <SearchIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
              <input 
                type="text" 
                placeholder="Find records by name or reference..." 
                className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm font-normal text-slate-800 outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
                value={searchTerm}
                onChange={e => { setSearchTerm(e.target.value); setCurrentPage(1); }}
              />
            </div>
            <div className="flex gap-2 w-full sm:w-auto overflow-x-auto no-scrollbar pb-1 sm:pb-0">
               <select aria-label="Filter transactions by type" value={filterType} className="cursor-pointer rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-700 outline-none hover:border-slate-400 focus:ring-2 focus:ring-slate-200" onChange={e => { setFilterType(e.target.value); setCurrentPage(1); }}>
                <option value="All">All Transactions</option>
                <option value="Tithe">Tithes Only</option>
                <option value="Expense">Expenses Only</option>
                <option value="Offering">Offerings</option>
                <option value="Salary">Staff Salaries</option>
              </select>
              <button onClick={handleExportCSV} className="rounded-lg border border-slate-200 p-2.5 text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors">
                 <Download size={20}/>
              </button>
            </div>
          </div>

          <div className="min-h-[360px] overflow-hidden rounded-xl border border-slate-200 bg-white">
             <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-4 py-3 sm:px-5">
                <div><h3 className="text-sm font-semibold text-slate-900">Transactions</h3><p className="mt-0.5 text-xs text-slate-500">Search, review and manage recorded income and expenses.</p></div>
                <p className="whitespace-nowrap text-xs tabular-nums text-slate-500">{filtered.length ? (currentPage - 1) * pageSize + 1 : 0}–{Math.min(currentPage * pageSize, filtered.length)} of {filtered.length}</p>
             </div>
             
             {filtered.length > 0 ? (
               <div className="overflow-x-auto">
                  <table className="w-full min-w-[760px] text-left">
                     <thead className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                        <tr>
                           <th className="px-4 py-3 sm:px-5">Date & reference</th>
                           <th className="px-4 py-3">Payer / recipient</th>
                           <th className="px-4 py-3">Category</th>
                           <th className="px-4 py-3">Source</th>
                           <th className="px-4 py-3 text-right sm:px-5">Amount (KES)</th>
                           <th className="px-4 py-3"></th>
                        </tr>
                     </thead>
                     <tbody className="divide-y divide-slate-50">
                        {paginatedTransactions.map(t => (
                          <tr key={t.id} className="hover:bg-slate-50 transition-colors group">
                             <td className="px-4 py-3 sm:px-5">
                                <p className="font-mono text-xs font-medium text-slate-700 mb-1">{t.reference}</p>
                                <p className="text-xs text-slate-500">{t.date}</p>
                             </td>
                             <td className="px-4 py-3">
                                <p className="text-sm font-medium text-slate-900">{t.memberName}</p>
                                <p className="mt-0.5 max-w-[240px] truncate text-xs text-slate-500">{t.notes || 'No notes'}</p>
                             </td>
                             <td className="px-4 py-3">
                                <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${t.category === 'Income' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                                   {t.type}
                                </span>
                             </td>
                             <td className="px-4 py-3">
                                <div className="flex flex-col">
                                   <span className={`text-xs font-medium ${t.source === 'INTEGRATED' ? 'text-indigo-700' : 'text-slate-500'}`}>
                                      {t.source}
                                   </span>
                                   <div className="flex items-center gap-2 mt-1">
                                      {t.paymentMethod === 'M-Pesa' ? <Smartphone size={12} className="text-brand-indigo"/> : <Banknote size={12} className="text-brand-emerald"/>}
                                      <span className="text-xs text-slate-600">{t.paymentMethod}</span>
                                   </div>
                                </div>
                             </td>
                             <td className={`px-4 py-3 text-right font-semibold text-sm tabular-nums ${t.category === 'Expense' ? 'text-rose-700' : 'text-slate-900'}`}>
                               {t.category === 'Expense' ? '-' : ''}{t.amount.toLocaleString()}
                             </td>
                             <td className="px-4 py-3 text-right relative">
                                <button 
                                  onClick={() => setOpenActionId(openActionId === t.id ? null : t.id)}
                                  className="p-2 text-slate-300 hover:text-slate-600 transition-all"
                                >
                                   <MoreHorizontal size={20}/>
                                </button>
                                {openActionId === t.id && (
                                  <div className="absolute right-10 top-full mt-2 w-48 bg-white border border-slate-100 rounded-2xl shadow-sm z-50 overflow-hidden animate-in fade-in slide-in-from-top-2">
                                     <button 
                                      onClick={() => { setViewingTransaction(t); setOpenActionId(null); }}
                                      className="flex w-full items-center gap-3 border-b border-slate-100 px-4 py-3 text-left text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
                                     >
                                        <Eye size={14} className="text-brand-primary"/> View Detail
                                     </button>
                                     {t.source === 'MANUAL' && (
                                       <>
                                         <button 
                                          onClick={() => { handleOpenForm(t); setOpenActionId(null); }}
                                          className="flex w-full items-center gap-3 border-b border-slate-100 px-4 py-3 text-left text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
                                         >
                                            <Edit2 size={14} className="text-brand-indigo"/> Modify
                                         </button>
                                         <button 
                                          onClick={() => { setShowDeleteConfirm(t.id); setOpenActionId(null); }}
                                          className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm font-medium text-rose-700 transition-colors hover:bg-rose-50"
                                         >
                                            <Trash2 size={14} className="text-rose-500"/> Delete
                                         </button>
                                       </>
                                     )}
                                     {t.source === 'INTEGRATED' && (
                                       <div className="px-6 py-3 bg-slate-50">
                                           <p className="text-[8px] font-black uppercase text-slate-400 leading-tight">Integrated (read-only)</p>
                                       </div>
                                     )}
                                  </div>
                                )}
                             </td>
                          </tr>
                        ))}
                     </tbody>
                  </table>
               </div>
             ) : (
               <div className="py-32 text-center space-y-6">
                  <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mx-auto">
                     <History size={40} className="text-slate-200" />
                  </div>
                  <div>
                    <h4 className="text-xl font-black text-slate-400 uppercase">No Transactions</h4>
                    <p className="text-sm font-medium text-slate-300">Start recording transactions to see them here.</p>
                  </div>
               </div>
             )}
            {filtered.length > 0 && (
              <div className="flex flex-col gap-3 border-t border-slate-200 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                <p className="text-xs text-slate-500">Page {currentPage} of {totalPages} · sorted newest first</p>
                <div className="flex items-center gap-2">
                  <button type="button" disabled={currentPage === 1} onClick={() => setCurrentPage(page => Math.max(1, page - 1))} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40">Previous</button>
                  <button type="button" disabled={currentPage >= totalPages} onClick={() => setCurrentPage(page => Math.min(totalPages, page + 1))} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40">Next</button>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-4 space-y-5">
           <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
             <h4 className="flex items-center gap-2 text-sm font-semibold text-slate-900"><BarChart3 size={17} className="text-slate-500"/> Income sources</h4>
             {incomeByType.length ? incomeByType.map(source => (
               <div key={source.label} className="space-y-2">
                 <div className="flex justify-between gap-3 text-sm"><span className="text-slate-600">{source.label}</span><span className="font-medium tabular-nums text-slate-900">{(source.pct * 100).toFixed(0)}% · KES {source.amount.toLocaleString()}</span></div>
                 <div className="h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-slate-700" style={{ width: `${source.pct * 100}%` }} /></div>
               </div>
             )) : <p className="text-sm text-slate-500">No income records yet.</p>}
           </section>
           <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
             <div className="flex items-center justify-between gap-3"><h4 className="flex items-center gap-2 text-sm font-semibold text-slate-900"><Wallet size={17} className="text-slate-500"/> Budgets</h4><button onClick={() => setShowBudgetModal(true)} className="text-sm font-medium text-slate-700 underline underline-offset-4 hover:text-slate-950">Set budget</button></div>
             {budgets.length ? budgets.map(budget => <div key={budget.id} className="space-y-2"><div className="flex justify-between gap-3 text-sm"><span className="text-slate-600">{budget.category}</span><span className="tabular-nums text-slate-700">KES {budget.spent.toLocaleString()} / {budget.amount.toLocaleString()}</span></div><div className="h-1.5 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full ${budget.spent > budget.amount ? 'bg-rose-600' : 'bg-slate-700'}`} style={{ width: `${Math.min((budget.spent / (budget.amount || 1)) * 100, 100)}%` }} /></div><p className="text-xs text-slate-500">{budget.month}</p></div>) : <p className="text-sm text-slate-500">No budgets set.</p>}
           </section>
           <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
             <div className="flex items-center justify-between gap-3"><h4 className="flex items-center gap-2 text-sm font-semibold text-slate-900"><Repeat size={17} className="text-slate-500"/> Recurring expenses</h4><button onClick={() => setShowRecurringModal(true)} className="text-sm font-medium text-slate-700 underline underline-offset-4 hover:text-slate-950">Add</button></div>
             {recurringExpenses.length ? recurringExpenses.map(item => <div key={item.id} className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3 last:border-0 last:pb-0"><div><p className="text-sm font-medium text-slate-800">{item.category}</p><p className="mt-1 text-xs text-slate-500">{item.frequency} · Next: {item.nextDate}</p></div><span className="whitespace-nowrap text-sm font-medium tabular-nums text-slate-900">KES {item.amount.toLocaleString()}</span></div>) : <p className="text-sm text-slate-500">No recurring expenses.</p>}
           </section>
        </div>
      </div>

      {/* Transaction Detail Modal */}
      {viewingTransaction && (
        <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-md z-[600] flex items-center justify-center p-4">
           <div ref={transactionDetailDialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="transaction-detail-title" className="bg-white rounded-xl w-full max-w-xl shadow-2xl overflow-hidden animate-in zoom-in duration-200 border border-white/20">
              <div className="p-8 sm:p-12 space-y-10 relative">
                 <button type="button" aria-label="Close transaction details" onClick={() => setViewingTransaction(null)} className="absolute top-8 right-8 p-3 hover:bg-slate-50 rounded-2xl transition-all text-slate-400"><X size={24}/></button>
                 
                 <div className="flex flex-col items-center text-center space-y-4">
                    <div className={`p-5 rounded-[2rem] shadow-xl ${viewingTransaction.category === 'Income' ? 'bg-brand-emerald text-white' : 'bg-brand-gold text-white'}`}>
                       {viewingTransaction.source === 'INTEGRATED' ? <Smartphone size={40}/> : <Receipt size={40}/>}
                    </div>
                    <div>
                       <h3 id="transaction-detail-title" className="text-3xl font-black text-slate-800 uppercase tracking-tight">Transaction Detail</h3>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1">Transaction Details</p>
                    </div>
                 </div>

                 <div className="bg-slate-50 rounded-[2.5rem] p-8 space-y-6 border border-slate-100">
                    <div className="flex justify-between items-center border-b border-slate-200/50 pb-4">
                       <span className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Reference ID</span>
                       <span className="font-mono text-sm font-black text-brand-indigo uppercase">{viewingTransaction.reference}</span>
                    </div>
                    <div className="flex justify-between items-center border-b border-slate-200/50 pb-4">
                       <span className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Member / Payee</span>
                       <span className="text-sm font-bold text-slate-800">{viewingTransaction.memberName}</span>
                    </div>
                    <div className="flex justify-between items-center border-b border-slate-200/50 pb-4">
                       <span className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Category</span>
                       <span className="text-sm font-bold text-slate-800">{viewingTransaction.type}</span>
                    </div>
                    <div className="flex justify-between items-center border-b border-slate-200/50 pb-4">
                       <span className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Payment Method</span>
                       <div className="flex items-center gap-2">
                          <CreditCard size={14} className="text-slate-400"/>
                          <span className="text-sm font-bold text-slate-800">{viewingTransaction.paymentMethod}</span>
                       </div>
                    </div>
                    <div className="flex justify-between items-center border-b border-slate-200/50 pb-4">
                       <span className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Source</span>
                       <div className="flex items-center gap-2">
                          <ShieldCheck size={14} className={viewingTransaction.source === 'INTEGRATED' ? 'text-brand-indigo' : 'text-slate-400'}/>
                          <span className={`text-[10px] font-black uppercase ${viewingTransaction.source === 'INTEGRATED' ? 'text-brand-indigo' : 'text-slate-500'}`}>{viewingTransaction.source}</span>
                       </div>
                    </div>
                    <div className="pt-4 flex justify-between items-end">
                       <span className="text-lg font-black uppercase text-brand-primary tracking-tight">Amount</span>
                       <div className="text-right">
                          <p className="text-4xl font-black text-slate-900 tracking-tighter">KES {viewingTransaction.amount.toLocaleString()}</p>
                          <p className="text-[9px] text-slate-400 font-bold uppercase mt-1">{viewingTransaction.date} • {viewingTransaction.category}</p>
                       </div>
                    </div>
                 </div>

                 <div className="flex gap-4">
                    <button 
                      onClick={() => window.print()}
                      className="flex-1 py-5 bg-slate-100 text-slate-500 rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-slate-200 transition-all flex items-center justify-center gap-2"
                    >
                       <Printer size={18}/> Print Receipt
                    </button>
                    <button 
                      onClick={() => setViewingTransaction(null)}
                      className="flex-[2] py-5 bg-brand-primary text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl hover:bg-brand-indigo transition-all"
                    >
                       Acknowledge
                    </button>
                 </div>
              </div>
           </div>
        </div>
      )}

      {/* Unified Transaction Form Modal (Modified for MANUAL source) */}
      {showFormModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[500] flex items-center justify-center p-0 sm:p-4">
          <div ref={transactionFormDialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="transaction-form-title" className="bg-white h-full sm:h-auto sm:rounded-[3.5rem] w-full sm:max-w-3xl shadow-2xl overflow-hidden animate-in zoom-in duration-200 flex flex-col">
             <form onSubmit={handleFormSubmit} className="flex flex-col h-full max-h-[95vh]">
               {saveError && <p role="alert" className="mx-6 mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{saveError}</p>}
                <div className="p-8 sm:p-12 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center flex-shrink-0">
                  <div className="flex items-center gap-6">
                    <div className={`p-4 rounded-[1.5rem] shadow-xl ${formData.category === 'Income' ? 'bg-brand-emerald text-white' : 'bg-brand-gold text-white'}`}>
                       {formData.category === 'Income' ? <TrendingUp size={28}/> : <TrendingDown size={28}/>}
                    </div>
                    <div>
                      <h3 id="transaction-form-title" className="text-2xl sm:text-3xl font-black text-slate-800 uppercase tracking-tight">
                        {typeof showFormModal !== 'string' ? 'Modify Record' : `Manual ${formData.category}`}
                      </h3>
                       <p className="text-slate-400 font-bold text-[10px] uppercase tracking-widest mt-1">Manual Entry</p>
                    </div>
                  </div>
                  <button type="button" onClick={() => setShowFormModal(null)} className="p-3 hover:bg-white rounded-2xl transition-all text-slate-400"><X size={28}/></button>
                </div>

                <div className="flex-1 overflow-y-auto p-8 sm:p-12 lg:p-16 space-y-10 no-scrollbar">
                   <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                      <div className="space-y-2">
                        <label htmlFor="transaction-payee" className="text-[10px] font-black uppercase text-slate-400 ml-2 tracking-widest">Description / Payee</label>
                        <input
                          id="transaction-payee"
                          required
                          className="w-full p-5 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-slate-700 focus:ring-2 focus:ring-brand-primary outline-none" 
                          placeholder={formData.category === 'Income' ? "e.g. David Ochieng" : "e.g. Nairobi Water"}
                          value={formData.memberName}
                          onChange={e => setFormData({...formData, memberName: e.target.value})}
                        />
                      </div>
                      <div className="space-y-2">
                        <label htmlFor="transaction-amount" className="text-[10px] font-black uppercase text-slate-400 ml-2 tracking-widest">Amount (KES)</label>
                        <input
                          id="transaction-amount"
                          required
                          type="number"
                          className="w-full p-5 bg-slate-50 border border-slate-100 rounded-2xl font-black text-slate-800 focus:ring-2 focus:ring-brand-primary outline-none text-xl" 
                          placeholder="0.00"
                          value={formData.amount}
                          onChange={e => setFormData({...formData, amount: Number(e.target.value)})}
                        />
                      </div>
                      <div className="space-y-2">
                        <label htmlFor="transaction-type" className="text-[10px] font-black uppercase text-slate-400 ml-2 tracking-widest">Transaction Type</label>
                        <select
                          id="transaction-type"
                          className="w-full p-5 bg-slate-50 border border-slate-100 rounded-2xl font-bold focus:ring-2 focus:ring-brand-primary outline-none cursor-pointer"
                          value={formData.type}
                          onChange={e => setFormData({...formData, type: e.target.value as TransactionType})}
                        >
                          {formData.category === 'Income' ? (
                            <>
                              <option value="Tithe">Tithe</option>
                              <option value="Offering">Offering</option>
                              <option value="Project">Special Project</option>
                              <option value="Harambee">Harambee</option>
                              <option value="Benevolence">Benevolence Giving</option>
                            </>
                          ) : (
                            <>
                              <option value="Salary">Staff Salary</option>
                              <option value="Utility">Utility Bill</option>
                              <option value="Maintenance">Maintenance</option>
                              <option value="Expense">General Expense</option>
                            </>
                          )}
                        </select>
                      </div>
                      <div className="space-y-2">
                        <label htmlFor="transaction-payment-method" className="text-[10px] font-black uppercase text-slate-400 ml-2 tracking-widest">Payment Method</label>
                        <select
                          id="transaction-payment-method"
                          className="w-full p-5 bg-slate-50 border border-slate-100 rounded-2xl font-bold focus:ring-2 focus:ring-brand-primary outline-none cursor-pointer"
                          value={formData.paymentMethod}
                          onChange={e => setFormData({...formData, paymentMethod: e.target.value as any})}
                        >
                          <option value="Cash">Physical Cash</option>
                          <option value="M-Pesa">Manual M-Pesa (receipt checked)</option>
                          <option value="Bank Transfer">Bank Transfer</option>
                          <option value="Cheque">Cheque</option>
                        </select>
                      </div>
                      <div className="space-y-2">
                        <label htmlFor="transaction-date" className="text-[10px] font-black uppercase text-slate-400 ml-2 tracking-widest">Date</label>
                        <input
                          id="transaction-date"
                          type="date"
                          required
                          className="w-full p-5 bg-slate-50 border border-slate-100 rounded-2xl font-bold focus:ring-2 focus:ring-brand-primary outline-none"
                          value={formData.date}
                          onChange={e => setFormData({...formData, date: e.target.value})}
                        />
                      </div>
                      <div className="space-y-2">
                        <label htmlFor="transaction-reference" className="text-[10px] font-black uppercase text-slate-400 ml-2 tracking-widest">Reference / Receipt #</label>
                        <input
                          id="transaction-reference"
                          className="w-full p-5 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-slate-700 uppercase focus:ring-2 focus:ring-brand-primary outline-none" 
                          placeholder="Auto-generated if empty"
                          value={formData.reference}
                          onChange={e => setFormData({...formData, reference: e.target.value})}
                        />
                      </div>
                      <div className="md:col-span-2 space-y-2">
                        <label htmlFor="transaction-notes" className="text-[10px] font-black uppercase text-slate-400 ml-2 tracking-widest">Internal Memo / Notes</label>
                        <textarea
                          id="transaction-notes"
                          className="w-full p-5 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-slate-700 focus:ring-2 focus:ring-brand-primary outline-none resize-none" 
                          rows={3}
                          placeholder="Brief explanation for the audit..."
                          value={formData.notes}
                          onChange={e => setFormData({...formData, notes: e.target.value})}
                        />
                      </div>
                   </div>

                   <div className="p-6 bg-brand-gold/5 rounded-[2rem] border border-dashed border-brand-gold/20 flex items-start gap-4">
                      <ShieldCheck className="text-brand-gold shrink-0 mt-1" size={20}/>
                       <p className="text-[11px] text-slate-600 font-medium leading-relaxed">Manual entries bypass integrated payment logic. Ensure physical receipts match the ledger reference to maintain accurate records.</p>
                   </div>
                </div>

                <div className="p-10 sm:p-14 border-t border-slate-100 bg-white flex flex-col sm:flex-row gap-4 flex-shrink-0">
                  <button type="button" onClick={() => setShowFormModal(null)} className="flex-1 py-5 font-black text-slate-400 hover:bg-slate-50 rounded-2xl uppercase text-xs tracking-widest transition-all">Cancel Entry</button>
                  <button 
                    type="submit" 
                    disabled={isProcessing}
                    className="flex-[2] py-5 bg-brand-primary text-white rounded-2xl font-black text-sm uppercase tracking-widest shadow-2xl hover:bg-brand-indigo transition-all flex items-center justify-center gap-3 disabled:opacity-50"
                  >
                    {isProcessing ? <Loader2 className="animate-spin" size={20}/> : <CheckCircle2 size={20}/>} 
                    {isProcessing ? 'Syncing...' : (typeof showFormModal === 'string' ? 'Save Transaction' : 'Update Transaction')}
                  </button>
                </div>
             </form>
          </div>
        </div>
      )}

      {/* Budget Modal */}
      {showBudgetModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[500] flex items-center justify-center p-4">
          <div ref={budgetDialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="budget-dialog-title" className="bg-white rounded-xl w-full max-w-md shadow-2xl p-10 space-y-8 animate-in zoom-in-95 duration-200">
            <h3 id="budget-dialog-title" className="text-2xl font-black text-slate-800 uppercase tracking-tight">Set Budget</h3>
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase text-slate-400 ml-2">Category</label>
                <input className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl font-bold outline-none focus:ring-2 focus:ring-brand-primary"
                  value={budgetForm.category} onChange={e => setBudgetForm({...budgetForm, category: e.target.value})} placeholder="e.g. Utilities" />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase text-slate-400 ml-2">Budget Amount (KES)</label>
                <input type="number" className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl font-bold outline-none focus:ring-2 focus:ring-brand-primary"
                  value={budgetForm.amount || ''} onChange={e => setBudgetForm({...budgetForm, amount: Number(e.target.value)})} />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase text-slate-400 ml-2">Spent So Far</label>
                <input type="number" className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl font-bold outline-none focus:ring-2 focus:ring-brand-primary"
                  value={budgetForm.spent || ''} onChange={e => setBudgetForm({...budgetForm, spent: Number(e.target.value)})} />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase text-slate-400 ml-2">Month (YYYY-MM)</label>
                <input className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl font-bold outline-none focus:ring-2 focus:ring-brand-primary"
                  value={budgetForm.month} onChange={e => setBudgetForm({...budgetForm, month: e.target.value})} placeholder="2026-07" />
              </div>
            </div>
            {saveError && <p role="alert" className="text-sm text-rose-700">{saveError}</p>}
            <div className="flex gap-4">
              <button onClick={() => { setSaveError(''); setShowBudgetModal(false); }} disabled={isProcessing} className="flex-1 py-4 font-black text-slate-400 hover:bg-slate-50 rounded-2xl uppercase text-xs disabled:opacity-50">Cancel</button>
              <button onClick={handleSetBudgetAction} disabled={isProcessing} className="flex-[2] py-4 bg-brand-primary text-white rounded-2xl font-black uppercase text-xs shadow-xl hover:bg-brand-indigo transition-all disabled:cursor-wait disabled:opacity-60">{isProcessing ? 'Saving…' : 'Save Budget'}</button>
            </div>
          </div>
        </div>
      )}

      {/* Recurring Expense Modal */}
      {showRecurringModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[500] flex items-center justify-center p-4">
          <div ref={recurringDialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="recurring-dialog-title" className="bg-white rounded-[3rem] w-full max-w-md shadow-2xl p-10 space-y-8 animate-in zoom-in-95 duration-200">
            <h3 id="recurring-dialog-title" className="text-2xl font-black text-slate-800 uppercase tracking-tight">Add Recurring Expense</h3>
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase text-slate-400 ml-2">Category</label>
                <input className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl font-bold outline-none focus:ring-2 focus:ring-brand-primary"
                  value={recurringForm.category} onChange={e => setRecurringForm({...recurringForm, category: e.target.value})} placeholder="e.g. Rent" />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase text-slate-400 ml-2">Amount (KES)</label>
                <input type="number" className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl font-bold outline-none focus:ring-2 focus:ring-brand-primary"
                  value={recurringForm.amount || ''} onChange={e => setRecurringForm({...recurringForm, amount: Number(e.target.value)})} />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase text-slate-400 ml-2">Frequency</label>
                <select className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl font-bold outline-none focus:ring-2 focus:ring-brand-primary"
                  value={recurringForm.frequency} onChange={e => setRecurringForm({...recurringForm, frequency: e.target.value as any})}>
                  <option>Weekly</option>
                  <option>Monthly</option>
                  <option>Quarterly</option>
                  <option>Yearly</option>
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase text-slate-400 ml-2">Next Due Date</label>
                <input type="date" className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl font-bold outline-none focus:ring-2 focus:ring-brand-primary"
                  value={recurringForm.nextDate} onChange={e => setRecurringForm({...recurringForm, nextDate: e.target.value})} />
              </div>
            </div>
            {saveError && <p role="alert" className="text-sm text-rose-700">{saveError}</p>}
            <div className="flex gap-4">
              <button onClick={() => { setSaveError(''); setShowRecurringModal(false); }} disabled={isProcessing} className="flex-1 py-4 font-black text-slate-400 hover:bg-slate-50 rounded-2xl uppercase text-xs disabled:opacity-50">Cancel</button>
              <button onClick={handleAddRecurringAction} disabled={isProcessing} className="flex-[2] py-4 bg-brand-primary text-white rounded-2xl font-black uppercase text-xs shadow-xl hover:bg-brand-indigo transition-all disabled:cursor-wait disabled:opacity-60">{isProcessing ? 'Saving…' : 'Save Recurring'}</button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-md z-[700] flex items-center justify-center p-4">
           <div ref={deleteTransactionDialogRef} tabIndex={-1} role="alertdialog" aria-modal="true" aria-labelledby="delete-transaction-title" aria-describedby="delete-transaction-description" className="bg-white rounded-[3rem] w-full max-w-md shadow-2xl p-12 space-y-10 animate-in zoom-in-95 duration-200 text-center border border-white/20">
              <div className="w-24 h-24 bg-rose-50 rounded-[2.5rem] flex items-center justify-center mx-auto text-rose-500 shadow-inner">
                 <AlertCircle size={48}/>
              </div>
              <div className="space-y-4">
                 <h3 id="delete-transaction-title" className="text-3xl font-black text-slate-800 uppercase tracking-tight leading-tight">Remove Record?</h3>
                 <p id="delete-transaction-description" className="text-slate-500 font-medium text-base leading-relaxed px-4">This action will permanently delete this transaction from the church ledger. This cannot be undone.</p>
              </div>
              <div className="flex flex-col gap-4">
                 <button 
                   onClick={() => { onDeleteTransaction(showDeleteConfirm); setShowDeleteConfirm(null); }}
                   className="w-full py-5 bg-rose-500 text-white rounded-[1.5rem] font-black text-xs uppercase tracking-widest shadow-xl shadow-rose-200 hover:bg-rose-600 transition-all"
                 >
                   Delete Permanently
                 </button>
                 <button onClick={() => setShowDeleteConfirm(null)} className="w-full py-5 bg-slate-50 text-slate-400 rounded-[1.5rem] font-black text-xs uppercase tracking-widest hover:bg-slate-100 transition-all">Cancel & Keep Record</button>
              </div>
           </div>
        </div>
      )}
    </div>
  );
};

export default FinanceReporting;
