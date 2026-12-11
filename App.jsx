import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  Clock, 
  Download, 
  Upload, 
  Trash2, 
  AlertCircle,
  Users,
  LogIn,
  LogOut,
  Coffee,
  Play,
  Edit2,
  X,
  Check,
  UserPlus
} from 'lucide-react';

// 預設人員與色票庫（供新增人員循環套用）
const DEFAULT_STAFF = [
  { name: '查', color: 'bg-blue-100 text-blue-700 border-blue-200', text: 'text-blue-400' },
  { name: '歐', color: 'bg-emerald-100 text-emerald-700 border-emerald-200', text: 'text-emerald-400' },
];

const COLOR_PALETTE = [
  { color: 'bg-blue-100 text-blue-700 border-blue-200', text: 'text-blue-400' },
  { color: 'bg-emerald-100 text-emerald-700 border-emerald-200', text: 'text-emerald-400' },
  { color: 'bg-purple-100 text-purple-700 border-purple-200', text: 'text-purple-400' },
  { color: 'bg-amber-100 text-amber-700 border-amber-200', text: 'text-amber-400' },
  { color: 'bg-rose-100 text-rose-700 border-rose-200', text: 'text-rose-400' },
  { color: 'bg-indigo-100 text-indigo-700 border-indigo-200', text: 'text-indigo-400' },
  { color: 'bg-teal-100 text-teal-700 border-teal-200', text: 'text-teal-400' },
];

const STORAGE_RECORDS_KEY = 'shendong_attendance_records_v2';
const STORAGE_STAFF_KEY = 'shendong_attendance_staff_v2';

const App = () => {
  // 從瀏覽器本機儲存讀取資料
  const [records, setRecords] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_RECORDS_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [staffList, setStaffList] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_STAFF_KEY);
      return saved ? JSON.parse(saved) : DEFAULT_STAFF;
    } catch {
      return DEFAULT_STAFF;
    }
  });

  const [newStaffName, setNewStaffName] = useState('');
  const [isAddingStaff, setIsAddingStaff] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState(new Date().toISOString().substring(0, 7));
  const fileInputRef = useRef(null);
  
  // 快速打卡選擇狀態
  const [quickSelect, setQuickSelect] = useState({
    name: staffList[0]?.name || '查',
    date: new Date().toISOString().substring(0, 10)
  });

  // 編輯狀態
  const [editingId, setEditingId] = useState(null);
  const [editBuffer, setEditBuffer] = useState(null);

  // 一鍵刪除確認視窗狀態
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  // 自動儲存打卡紀錄到瀏覽器
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_RECORDS_KEY, JSON.stringify(records));
    } catch (err) {
      console.error("儲存紀錄失敗:", err);
    }
  }, [records]);

  // 自動儲存人員名單到瀏覽器
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_STAFF_KEY, JSON.stringify(staffList));
    } catch (err) {
      console.error("儲存人員名單失敗:", err);
    }
  }, [staffList]);

  // --- 人員管理功能 ---
  const handleAddStaff = (e) => {
    e.preventDefault();
    const trimmedName = newStaffName.trim();
    if (!trimmedName) return;
    if (staffList.some(s => s.name === trimmedName)) {
      setNewStaffName('');
      setIsAddingStaff(false);
      return;
    }

    const palette = COLOR_PALETTE[staffList.length % COLOR_PALETTE.length];
    const updatedList = [...staffList, { name: trimmedName, ...palette }];
    setStaffList(updatedList);
    setQuickSelect(prev => ({ ...prev, name: trimmedName }));
    setNewStaffName('');
    setIsAddingStaff(false);
  };

  // --- 工具函式 ---
  const getCurrentTime = () => {
    return new Date().toTimeString().split(' ')[0];
  };

  // 自動格式化時間輸入（直接鍵入數字自動補上冒號，維持 00:00:00 格式）
  const formatTimeInput = (val) => {
    const digits = val.replace(/\D/g, '').slice(0, 6);
    if (digits.length <= 2) return digits;
    if (digits.length <= 4) return `${digits.slice(0, 2)}:${digits.slice(2)}`;
    return `${digits.slice(0, 2)}:${digits.slice(2, 4)}:${digits.slice(4, 6)}`;
  };

  // 儲存時自動補齊不足的位數（例如輸入 0930 自動補成 09:30:00）
  const normalizeTimeStr = (val) => {
    const digits = (val || '').replace(/\D/g, '').padEnd(6, '0').slice(0, 6);
    const h = Math.min(23, parseInt(digits.slice(0, 2), 10) || 0).toString().padStart(2, '0');
    const m = Math.min(59, parseInt(digits.slice(2, 4), 10) || 0).toString().padStart(2, '0');
    const s = Math.min(59, parseInt(digits.slice(4, 6), 10) || 0).toString().padStart(2, '0');
    return `${h}:${m}:${s}`;
  };

  const timeToSeconds = (timeStr) => {
    if (!timeStr || typeof timeStr !== 'string') return 0;
    const parts = timeStr.split(':').map(Number);
    return (parts[0] || 0) * 3600 + (parts[1] || 0) * 60 + (parts[2] || 0);
  };

  const secondsToTime = (totalSeconds) => {
    if (totalSeconds < 0) return "00:00:00";
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    const s = totalSeconds % 60;
    return [h, m, s].map(v => v.toString().padStart(2, '0')).join(':');
  };

  const calculateDailyStats = (record) => {
    const start = timeToSeconds(record.startTime);
    const end = timeToSeconds(record.endTime);
    const bStart = timeToSeconds(record.breakStart);
    const bEnd = timeToSeconds(record.breakEnd);
    const breakDuration = Math.max(0, bEnd - bStart);
    const totalDuration = Math.max(0, end - start);
    return {
      workSec: Math.max(0, totalDuration - breakDuration),
      breakSec: breakDuration
    };
  };

  // --- 核心邏輯：快速打卡同步 ---
  const handleQuickClock = (field) => {
    const currentTime = getCurrentTime();
    setRecords(prev => {
      const existingIndex = prev.findIndex(r => r.name === quickSelect.name && r.date === quickSelect.date);
      let updated;
      if (existingIndex > -1) {
        updated = [...prev];
        updated[existingIndex] = { ...updated[existingIndex], [field]: currentTime };
      } else {
        const newRecord = {
          id: Date.now().toString() + Math.random().toString(36).substring(2, 6),
          name: quickSelect.name,
          date: quickSelect.date,
          startTime: field === 'startTime' ? currentTime : '00:00:00',
          endTime: field === 'endTime' ? currentTime : '00:00:00',
          breakStart: field === 'breakStart' ? currentTime : '00:00:00',
          breakEnd: field === 'breakEnd' ? currentTime : '00:00:00',
          createdAt: new Date().toISOString()
        };
        updated = [newRecord, ...prev];
      }
      return updated.sort((a, b) => new Date(b.date) - new Date(a.date));
    });
  };

  // --- 編輯功能 ---
  const startEditing = (record) => {
    setEditingId(record.id);
    setEditBuffer({ ...record });
  };

  const saveEdit = () => {
    if (!editBuffer || !editingId) return;
    const normalizedBuffer = {
      ...editBuffer,
      startTime: normalizeTimeStr(editBuffer.startTime),
      endTime: normalizeTimeStr(editBuffer.endTime),
      breakStart: normalizeTimeStr(editBuffer.breakStart),
      breakEnd: normalizeTimeStr(editBuffer.breakEnd),
    };
    setRecords(prev => prev.map(r => (r.id === editingId ? normalizedBuffer : r)));
    setEditingId(null);
    setEditBuffer(null);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditBuffer(null);
  };

  const handleDelete = (id) => {
    setRecords(prev => prev.filter(r => r.id !== id));
  };

  // 一鍵刪除所有紀錄
  const handleClearAll = () => {
    setRecords([]);
    setShowClearConfirm(false);
  };

  // --- CSV 匯出與匯入功能 ---
  const exportCSV = () => {
    const headers = ["姓名", "日期", "上班時間", "下班時間", "休息開始", "休息結束", "工作時數", "休息時數"];
    const rows = records.map(r => {
      const stats = calculateDailyStats(r);
      return [r.name, r.date, r.startTime, r.endTime, r.breakStart, r.breakEnd, secondsToTime(stats.workSec), secondsToTime(stats.breakSec)];
    });
    const csvContent = "\uFEFF" + [headers, ...rows].map(e => e.join(",")).join("\n");
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `工時紀錄_${new Date().toLocaleDateString()}.csv`;
    link.click();
  };

  const importCSV = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result;
        if (typeof text !== 'string') return;
        const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter(line => line.trim() !== '');
        if (lines.length <= 1) return;

        const imported = [];
        const newStaffNames = new Set();

        for (let i = 1; i < lines.length; i++) {
          const cols = lines[i].split(',').map(c => c.trim());
          if (cols.length >= 6) {
            const [name, date, startTime, endTime, breakStart, breakEnd] = cols;
            if (name && date) {
              imported.push({
                id: Date.now().toString() + '-' + i + '-' + Math.random().toString(36).substring(2, 5),
                name,
                date,
                startTime: normalizeTimeStr(startTime),
                endTime: normalizeTimeStr(endTime),
                breakStart: normalizeTimeStr(breakStart),
                breakEnd: normalizeTimeStr(breakEnd),
                createdAt: new Date().toISOString()
              });
              newStaffNames.add(name);
            }
          }
        }

        if (imported.length > 0) {
          setRecords(prev => [...imported, ...prev].sort((a, b) => new Date(b.date) - new Date(a.date)));
          setStaffList(prev => {
            const existingNames = new Set(prev.map(s => s.name));
            const updated = [...prev];
            newStaffNames.forEach(name => {
              if (!existingNames.has(name)) {
                const palette = COLOR_PALETTE[updated.length % COLOR_PALETTE.length];
                updated.push({ name, ...palette });
              }
            });
            return updated;
          });
        }
      } catch (err) {
        console.error("匯入 CSV 失敗:", err);
      }
      e.target.value = '';
    };
    reader.readAsText(file, 'UTF-8');
  };

  // --- 統計數據 ---
  const personMonthlyStats = useMemo(() => {
    const filtered = records.filter(r => r.date.startsWith(selectedMonth));
    return staffList.map(staff => {
      const staffRecords = filtered.filter(r => r.name === staff.name);
      let totalWorkSec = 0, totalBreakSec = 0;
      staffRecords.forEach(r => {
        const { workSec, breakSec } = calculateDailyStats(r);
        totalWorkSec += workSec;
        totalBreakSec += breakSec;
      });
      return { ...staff, work: secondsToTime(totalWorkSec), break: secondsToTime(totalBreakSec), count: staffRecords.length };
    });
  }, [records, selectedMonth, staffList]);

  return (
    <div className="min-h-screen w-fit min-w-full bg-slate-50 p-4 md:p-8 font-sans">
      {/* 一鍵刪除確認視窗 */}
      {showClearConfirm && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="p-3 bg-rose-100 rounded-full">
                <AlertCircle size={24} />
              </div>
              <h3 className="text-xl font-black text-slate-800">確定要一鍵刪除嗎？</h3>
            </div>
            <p className="text-slate-600 text-sm leading-relaxed">
              此操作將會永久刪除清單中所有的 <span className="font-bold text-rose-600">{records.length}</span> 筆打卡紀錄，且刪除後無法復原。建議您先匯出 CSV 報表備份。
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                onClick={() => setShowClearConfirm(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl transition-colors"
              >
                取消
              </button>
              <button
                onClick={handleClearAll}
                className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl shadow-lg shadow-rose-100 transition-colors flex items-center gap-1.5"
              >
                <Trash2 size={16} /> 確認全部刪除
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="max-w-[1600px] min-w-[1200px] mx-auto space-y-6">
        
        {/* Header */}
        <div className="flex items-center justify-between bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
          <div>
            <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
              <Clock className="text-blue-600" /> 伸動保健室｜工時管理系統 v2.0
            </h1>
            <p className="text-slate-500 text-sm mt-1">本機自動儲存模式：按下打卡後清單資料將自動更新並儲存在瀏覽器中</p>
          </div>
          <div className="flex items-center gap-3">
            {records.length > 0 && (
              <button 
                onClick={() => setShowClearConfirm(true)} 
                className="flex items-center gap-2 px-5 py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 rounded-xl transition-all font-bold"
              >
                <Trash2 size={18} /> 一鍵刪除全部
              </button>
            )}
            <input 
              type="file" 
              accept=".csv" 
              ref={fileInputRef} 
              onChange={importCSV} 
              className="hidden" 
            />
            <button 
              onClick={() => fileInputRef.current?.click()} 
              className="flex items-center gap-2 px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-all font-bold"
            >
              <Upload size={18} /> 匯入 CSV
            </button>
            <button onClick={exportCSV} className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl transition-all font-bold shadow-lg shadow-blue-100">
              <Download size={18} /> 匯出 CSV 報表
            </button>
          </div>
        </div>

        <div className="grid grid-cols-12 gap-6">
          
          {/* 左側：控制面板 */}
          <div className="col-span-3 space-y-6">
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
              <div className="flex items-center justify-between border-b pb-3 mb-4">
                <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                  <LogIn size={20} className="text-blue-600" /> 快速同步打卡
                </h2>
                <button
                  type="button"
                  onClick={() => setIsAddingStaff(!isAddingStaff)}
                  className="text-xs flex items-center gap-1 text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100 px-2.5 py-1 rounded-lg font-bold transition-colors"
                  title="新增人員"
                >
                  <UserPlus size={14} /> 新增人員
                </button>
              </div>

              {/* 手動新增人員區塊 */}
              {isAddingStaff && (
                <form onSubmit={handleAddStaff} className="mb-4 p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                  <label className="text-[10px] font-black text-slate-500 uppercase">輸入新人員名稱</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="例如：王小明"
                      className="flex-1 px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500"
                      value={newStaffName}
                      onChange={(e) => setNewStaffName(e.target.value)}
                      autoFocus
                    />
                    <button
                      type="submit"
                      className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg transition-colors"
                    >
                      確定
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsAddingStaff(false)}
                      className="px-2 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-600 text-xs font-bold rounded-lg transition-colors"
                    >
                      取消
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase">人員</label>
                    <select 
                      className="w-full p-2 bg-slate-100 border-none rounded-lg font-bold focus:ring-2 focus:ring-blue-500"
                      value={quickSelect.name}
                      onChange={(e) => setQuickSelect({...quickSelect, name: e.target.value})}
                    >
                      {staffList.map(opt => <option key={opt.name} value={opt.name}>{opt.name}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase">日期</label>
                    <input 
                      type="date"
                      className="w-full p-2 bg-slate-100 border-none rounded-lg text-sm"
                      value={quickSelect.date}
                      onChange={(e) => setQuickSelect({...quickSelect, date: e.target.value})}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2">
                  <button onClick={() => handleQuickClock('startTime')} className="flex flex-col items-center p-3 rounded-xl border border-blue-100 bg-blue-50 text-blue-600 hover:bg-blue-100 transition-all">
                    <LogIn size={22} className="mb-1" />
                    <span className="text-sm font-bold">上班</span>
                  </button>
                  <button onClick={() => handleQuickClock('endTime')} className="flex flex-col items-center p-3 rounded-xl border border-rose-100 bg-rose-50 text-rose-600 hover:bg-rose-100 transition-all">
                    <LogOut size={22} className="mb-1" />
                    <span className="text-sm font-bold">下班</span>
                  </button>
                  <button onClick={() => handleQuickClock('breakStart')} className="flex flex-col items-center p-3 rounded-xl border border-amber-100 bg-amber-50 text-amber-600 hover:bg-amber-100 transition-all">
                    <Coffee size={22} className="mb-1" />
                    <span className="text-sm font-bold">休息開始</span>
                  </button>
                  <button onClick={() => handleQuickClock('breakEnd')} className="flex flex-col items-center p-3 rounded-xl border border-emerald-100 bg-emerald-50 text-emerald-600 hover:bg-emerald-100 transition-all">
                    <Play size={22} className="mb-1" />
                    <span className="text-sm font-bold">休息結束</span>
                  </button>
                </div>
                <p className="text-[10px] text-slate-400 text-center italic mt-2">※ 點擊後，清單內對應日期的時間會立即跳動更新</p>
              </div>
            </div>

            {/* 月統計 */}
            <div className="bg-slate-900 p-6 rounded-2xl shadow-lg text-white">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-lg font-bold flex items-center gap-2">
                  <Users size={20} className="text-blue-400" /> 每人月統計
                </h2>
                <input 
                  type="month"
                  className="bg-slate-800 border-none text-white text-[10px] rounded p-1 outline-none"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                />
              </div>
              <div className="space-y-4">
                {personMonthlyStats.map(stat => (
                  <div key={stat.name} className="p-3 bg-white/5 rounded-xl border border-white/10">
                    <div className="flex justify-between items-center mb-2">
                      <span className="font-black text-lg">{stat.name}</span>
                      <span className="text-[10px] opacity-50 uppercase tracking-widest">{stat.count} 筆紀錄</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-center">
                      <div className="p-2 bg-blue-500/10 rounded-lg">
                        <div className="text-[9px] opacity-60">總工時</div>
                        <div className="font-mono text-blue-400 font-bold">{stat.work}</div>
                      </div>
                      <div className="p-2 bg-emerald-500/10 rounded-lg">
                        <div className="text-[9px] opacity-60">總休息</div>
                        <div className="font-mono text-emerald-400 font-bold">{stat.break}</div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* 右側：打卡紀錄清單 */}
          <div className="col-span-9">
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200">
              <div className="p-6 border-b border-slate-100 flex justify-between items-center">
                <h2 className="text-xl font-black text-slate-800">打卡紀錄與工時清單</h2>
                <span className="text-xs text-slate-400">所有時間點皆可點擊右側鉛筆進行手動微調</span>
              </div>
              
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-slate-50 text-slate-400 text-[11px] font-black uppercase tracking-widest">
                    <th className="px-6 py-4">日期</th>
                    <th className="px-6 py-4">人員</th>
                    <th className="px-6 py-4">上班時間</th>
                    <th className="px-6 py-4">下班時間</th>
                    <th className="px-6 py-4">休息開始</th>
                    <th className="px-6 py-4">休息結束</th>
                    <th className="px-6 py-4">總工時</th>
                    <th className="px-6 py-4 text-center">操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {records.map((r) => {
                    const isEditing = editingId === r.id;
                    const stats = calculateDailyStats(isEditing ? editBuffer : r);
                    const staffColor = staffList.find(s => s.name === r.name)?.color || 'bg-slate-100 text-slate-700 border-slate-200';

                    return (
                      <tr key={r.id} className="hover:bg-slate-50 transition-colors">
                        <td className="px-6 py-4 text-sm font-bold text-slate-700">{r.date}</td>
                        <td className="px-6 py-4">
                          <span className={`px-4 py-1.5 rounded-full text-sm font-black border ${staffColor}`}>
                            {r.name}
                          </span>
                        </td>
                        
                        {/* 時間欄位：正常 vs 編輯模式 */}
                        {['startTime', 'endTime', 'breakStart', 'breakEnd'].map(field => (
                          <td key={field} className="px-6 py-4 font-mono text-sm">
                            {isEditing ? (
                              <input 
                                type="text"
                                inputMode="numeric"
                                maxLength={8}
                                placeholder="00:00:00"
                                className="w-24 p-1 border rounded text-center bg-blue-50 focus:ring-2 focus:ring-blue-400 outline-none"
                                value={editBuffer[field]}
                                onChange={(e) => setEditBuffer({
                                  ...editBuffer, 
                                  [field]: formatTimeInput(e.target.value)
                                })}
                              />
                            ) : (
                              <span className={field.includes('Time') ? 'text-slate-800 font-bold' : 'text-slate-400 italic'}>
                                {r[field]}
                              </span>
                            )}
                          </td>
                        ))}

                        <td className="px-6 py-4">
                          <span className="bg-slate-800 text-white font-mono px-3 py-1 rounded text-sm font-bold">
                            {secondsToTime(stats.workSec)}
                          </span>
                        </td>

                        <td className="px-6 py-4">
                          <div className="flex items-center justify-center gap-2">
                            {isEditing ? (
                              <>
                                <button onClick={saveEdit} className="p-2 text-emerald-600 hover:bg-emerald-50 rounded-full" title="儲存">
                                  <Check size={18} />
                                </button>
                                <button onClick={cancelEdit} className="p-2 text-slate-400 hover:bg-slate-50 rounded-full" title="取消">
                                  <X size={18} />
                                </button>
                              </>
                            ) : (
                              <>
                                <button onClick={() => startEditing(r)} className="p-2 text-blue-400 hover:text-blue-600 hover:bg-blue-50 rounded-full transition-all">
                                  <Edit2 size={16} />
                                </button>
                              <button onClick={() => handleDelete(r.id)} className="p-2 text-slate-200 hover:text-rose-600 hover:bg-rose-50 rounded-full transition-all">
                                  <Trash2 size={16} />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {records.length === 0 && <div className="p-20 text-center text-slate-400 italic">目前尚無資料，請從左側開始打卡</div>}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default App;
