import { useState, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import type { InventoryTicket, MaterialItem, TicketItemMaterialMapping } from '../types';
import { updateTicket } from '../services/api';
import { triggerCrayonCelebration } from './ThreeCelebrationBurst';

interface MaterialMappingModalProps {
  ticket: InventoryTicket;
  materials: MaterialItem[];
  canEdit: boolean;
  onClose: () => void;
  onSaved: () => void;
}

interface ActiveDropdownState {
  itemKey: string;
  field: 'code' | 'partName';
  top: number;
  left: number;
  width: number;
}

export default function MaterialMappingModal({
  ticket,
  materials,
  canEdit,
  onClose,
  onSaved
}: MaterialMappingModalProps) {
  const initialCount = useMemo(() => {
    const existingNums = Object.keys(ticket.itemMaterials || {})
      .map(k => parseInt(k, 10))
      .filter(n => !isNaN(n));
    const maxExisting = existingNums.length > 0 ? Math.max(...existingNums) : 0;
    return Math.max(ticket.itemCount || 0, maxExisting, 1);
  }, [ticket]);

  const [rowCount, setRowCount] = useState<number>(initialCount);
  const [rows, setRows] = useState<Record<string, TicketItemMaterialMapping>>(() => {
    const init: Record<string, TicketItemMaterialMapping> = {};
    const existing = ticket.itemMaterials || {};
    Object.entries(existing).forEach(([k, val]) => {
      const normalizedKey = String(parseInt(k, 10) || k);
      init[normalizedKey] = {
        materialCode: val.materialCode || '',
        partName: val.partName || '',
        headType: val.headType || '',
        category: val.category || ''
      };
    });
    return init;
  });

  const [activeDropdown, setActiveDropdown] = useState<ActiveDropdownState | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmDuplicateSave, setConfirmDuplicateSave] = useState(false);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);
  const activeInputRef = useRef<HTMLInputElement | null>(null);
  const rowInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  useEffect(() => {
    const handleMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(target) &&
        activeInputRef.current &&
        !activeInputRef.current.contains(target)
      ) {
        setActiveDropdown(null);
      }
    };
    const handleScrollOrResize = () => {
      if (activeInputRef.current) {
        const rect = activeInputRef.current.getBoundingClientRect();
        setActiveDropdown(prev =>
          prev
            ? {
                ...prev,
                top: rect.bottom + 4,
                left: rect.left,
                width: Math.max(rect.width, 320)
              }
            : null
        );
      }
    };
    document.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, []);

  const openDropdownForInput = (
    itemKey: string,
    field: 'code' | 'partName',
    inputEl: HTMLInputElement
  ) => {
    if (!canEdit) return;
    activeInputRef.current = inputEl;
    const rect = inputEl.getBoundingClientRect();
    const dropdownWidth = Math.max(rect.width, 340);
    const maxLeft = Math.max(10, window.innerWidth - dropdownWidth - 14);
    setActiveDropdown({
      itemKey,
      field,
      top: rect.bottom + 4,
      left: Math.min(rect.left, maxLeft),
      width: dropdownWidth
    });
  };

  const handleCodeChange = (itemKey: string, val: string, inputEl: HTMLInputElement) => {
    const trimmed = val.trim().toLowerCase();
    const exactMatch = trimmed
      ? materials.find(m => m.name.trim().toLowerCase() === trimmed)
      : undefined;

    setRows(prev => {
      const current = prev[itemKey] || { materialCode: '', partName: '' };
      if (exactMatch) {
        return {
          ...prev,
          [itemKey]: {
            materialCode: val,
            partName: exactMatch.partName || '',
            headType: exactMatch.headType || '',
            category: exactMatch.category || ''
          }
        };
      }
      return {
        ...prev,
        [itemKey]: {
          ...current,
          materialCode: val
        }
      };
    });
    openDropdownForInput(itemKey, 'code', inputEl);
  };

  const handlePartNameChange = (itemKey: string, val: string, inputEl: HTMLInputElement) => {
    setRows(prev => {
      const current = prev[itemKey] || { materialCode: '', partName: '' };
      return {
        ...prev,
        [itemKey]: {
          ...current,
          partName: val
        }
      };
    });
    openDropdownForInput(itemKey, 'partName', inputEl);
  };

  const handleSelectMaterial = (itemKey: string, mat: MaterialItem) => {
    const targetCode = (mat.name || '').trim().toLowerCase();
    const targetPart = (mat.partName || '').trim().toLowerCase();
    const conflictingKeys: string[] = [];

    for (let i = 1; i <= rowCount; i++) {
      const k = String(i);
      if (k === itemKey) continue;
      const existing = rows[k];
      if (!existing) continue;
      const exCode = existing.materialCode.trim().toLowerCase();
      const exPart = existing.partName.trim().toLowerCase();
      if ((targetCode && exCode === targetCode) || (!targetCode && targetPart && !exCode && exPart === targetPart)) {
        conflictingKeys.push(k);
      }
    }

    setRows(prev => ({
      ...prev,
      [itemKey]: {
        materialCode: mat.name || '',
        partName: mat.partName || '',
        headType: mat.headType || '',
        category: mat.category || ''
      }
    }));
    setConfirmDuplicateSave(false);

    if (conflictingKeys.length > 0) {
      const matLabel = `${mat.name || ''}${mat.partName ? `（${mat.partName}）` : ''}`;
      setNotice(
        `重複物料警示：項目 #${itemKey} 選取的「${matLabel}」與項目 #${conflictingKeys.join('、#')} 重複！`
      );
    } else {
      setNotice(null);
    }
    setActiveDropdown(null);
  };

  const handleClearRow = (itemKey: string) => {
    setRows(prev => {
      const next = { ...prev };
      delete next[itemKey];
      return next;
    });
    setConfirmDuplicateSave(false);
    setNotice(null);
  };

  const dropdownResults = useMemo(() => {
    if (!activeDropdown) return [];
    const current = rows[activeDropdown.itemKey];
    if (activeDropdown.field === 'code') {
      const kw = (current?.materialCode || '').trim().toLowerCase();
      if (!kw) return materials.slice(0, 30);
      return materials
        .filter(
          m =>
            m.name.toLowerCase().includes(kw) ||
            (m.partName || '').toLowerCase().includes(kw)
        )
        .sort((a, b) => {
          const aStarts = a.name.toLowerCase().startsWith(kw) ? 0 : 1;
          const bStarts = b.name.toLowerCase().startsWith(kw) ? 0 : 1;
          if (aStarts !== bStarts) return aStarts - bStarts;
          return a.name.localeCompare(b.name);
        })
        .slice(0, 30);
    } else {
      const kw = (current?.partName || '').trim().toLowerCase();
      if (!kw) return materials.filter(m => !!(m.partName || '').trim()).slice(0, 30);
      return materials
        .filter(
          m =>
            (m.partName || '').toLowerCase().includes(kw) ||
            (m.headType || '').toLowerCase().includes(kw) ||
            m.name.toLowerCase().includes(kw)
        )
        .sort((a, b) => {
          const aPart = (a.partName || '').toLowerCase().includes(kw) ? 0 : 1;
          const bPart = (b.partName || '').toLowerCase().includes(kw) ? 0 : 1;
          if (aPart !== bPart) return aPart - bPart;
          return (a.partName || '').localeCompare(b.partName || '', 'zh-TW');
        })
        .slice(0, 30);
    }
  }, [activeDropdown, rows, materials]);

  const mappedCount = useMemo(() => {
    return Array.from({ length: rowCount }, (_, i) => String(i + 1)).filter(k => {
      const r = rows[k];
      return r && (r.materialCode.trim() || r.partName.trim());
    }).length;
  }, [rowCount, rows]);

  const duplicateInfo = useMemo(() => {
    const groups = new Map<string, { label: string; itemKeys: string[] }>();
    const usedByCode: Record<string, string[]> = {};
    const usedByPartName: Record<string, string[]> = {};

    for (let i = 1; i <= rowCount; i++) {
      const key = String(i);
      const r = rows[key];
      if (!r) continue;
      const code = r.materialCode.trim();
      const part = r.partName.trim();
      if (!code && !part) continue;

      if (code) {
        const normCode = code.toLowerCase();
        if (!usedByCode[normCode]) usedByCode[normCode] = [];
        usedByCode[normCode].push(key);

        const groupKey = `code:${normCode}`;
        const existingGroup = groups.get(groupKey);
        if (existingGroup) {
          existingGroup.itemKeys.push(key);
        } else {
          groups.set(groupKey, {
            label: part ? `${code}（${part}）` : code,
            itemKeys: [key]
          });
        }
      } else if (part) {
        const normPart = part.toLowerCase();
        if (!usedByPartName[normPart]) usedByPartName[normPart] = [];
        usedByPartName[normPart].push(key);

        const groupKey = `name:${normPart}`;
        const existingGroup = groups.get(groupKey);
        if (existingGroup) {
          existingGroup.itemKeys.push(key);
        } else {
          groups.set(groupKey, {
            label: part,
            itemKeys: [key]
          });
        }
      }
    }

    const duplicateGroups: Array<{ key: string; label: string; itemKeys: string[] }> = [];
    const duplicateMap: Record<string, { label: string; otherItemKeys: string[] }> = {};

    groups.forEach((val, key) => {
      if (val.itemKeys.length >= 2) {
        duplicateGroups.push({ key, label: val.label, itemKeys: val.itemKeys });
        val.itemKeys.forEach(itemKey => {
          duplicateMap[itemKey] = {
            label: val.label,
            otherItemKeys: val.itemKeys.filter(k => k !== itemKey)
          };
        });
      }
    });

    return { duplicateGroups, duplicateMap, usedByCode, usedByPartName };
  }, [rowCount, rows]);

  useEffect(() => {
    if (duplicateInfo.duplicateGroups.length === 0) {
      setConfirmDuplicateSave(false);
      setLiveAnnouncement('');
      return;
    }
    const summary = duplicateInfo.duplicateGroups
      .map(g => `${g.label} 重複於項目 ${g.itemKeys.map(k => `#${k}`).join('、')}`)
      .join('；');
    const timer = window.setTimeout(() => {
      setLiveAnnouncement(`偵測到重複物料：${summary}`);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [duplicateInfo.duplicateGroups]);

  const executeSave = async () => {
    if (!canEdit) return;
    setIsSaving(true);
    try {
      const payload: Record<string, TicketItemMaterialMapping> = {};
      for (let i = 1; i <= rowCount; i++) {
        const key = String(i);
        const r = rows[key];
        if (r && (r.materialCode.trim() || r.partName.trim())) {
          payload[key] = {
            materialCode: r.materialCode.trim(),
            partName: r.partName.trim(),
            ...(r.headType ? { headType: r.headType.trim() } : {}),
            ...(r.category ? { category: r.category.trim() } : {})
          };
        }
      }
      await updateTicket(ticket.id, { itemMaterials: payload });
      triggerCrayonCelebration('normal');
      onSaved();
      onClose();
    } catch (err) {
      console.error(err);
      setNotice('儲存物料對應失敗，請稍後再試。');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSave = async () => {
    if (!canEdit) return;
    if (duplicateInfo.duplicateGroups.length > 0 && !confirmDuplicateSave) {
      setConfirmDuplicateSave(true);
      const firstDupKey = duplicateInfo.duplicateGroups[0]?.itemKeys[0];
      if (firstDupKey && rowInputRefs.current[firstDupKey]) {
        rowInputRefs.current[firstDupKey]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return;
    }
    await executeSave();
  };

  return createPortal(
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0,0,0,0.58)',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 15000,
        padding: '16px'
      }}
    >
      <div
        className="doodle-border"
        style={{
          backgroundColor: 'var(--crayon-paper)',
          padding: '24px',
          width: '100%',
          maxWidth: '920px',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          gap: '14px'
        }}
      >
        {/* Modal Header */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderBottom: '2.5px dashed var(--crayon-dark)',
            paddingBottom: '12px',
            flexWrap: 'wrap',
            gap: '10px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <h3 style={{ margin: 0, fontSize: '1.55rem', color: 'var(--crayon-purple)' }}>
              🔗 物料對應設定 — 單號 {ticket.id}
            </h3>
            <span
              style={{
                backgroundColor: '#fff9c4',
                border: '2px dashed var(--crayon-orange)',
                padding: '3px 12px',
                borderRadius: '14px',
                fontWeight: 'bold',
                fontSize: '0.95rem',
                color: '#d84315'
              }}
            >
              已對應：{mappedCount} / {rowCount} 項
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'none',
              border: 'none',
              fontSize: '1.7rem',
              cursor: 'pointer',
              color: 'var(--crayon-red)',
              fontWeight: 'bold',
              lineHeight: 1
            }}
          >
            ×
          </button>
        </div>

        {/* Helper Banner */}
        <div
          style={{
            backgroundColor: '#e3f2fd',
            border: '2px dashed var(--crayon-blue)',
            borderRadius: '10px',
            padding: '10px 14px',
            fontSize: '0.92rem',
            fontWeight: 'bold',
            color: '#1e3a8a',
            lineHeight: 1.5
          }}
        >
          💡 操作說明：
          ① 於「<strong>物料品號</strong>」輸入完整品號會自動帶出物料品名，亦可輸入品號關鍵字從清單點選帶入；
          ② 於「<strong>物料品名</strong>」輸入關鍵字，會即時顯示查詢結果供點選並自動帶入對應品號與品名；
          ③ 儲存後將同步顯示於「<strong>盤點單管理</strong>」與「<strong>盤點單流程</strong>」的<strong>複盤項目</strong>中。
        </div>

        {/* Single polite live region for duplicate material announcements */}
        <div aria-live="polite" className="visually-hidden">
          {liveAnnouncement}
        </div>

        {/* Duplicate Materials Persistent Warning Banner */}
        {duplicateInfo.duplicateGroups.length > 0 && (
          <div
            style={{
              backgroundColor: '#fef2f2',
              border: '2.5px dashed #dc2626',
              color: '#991b1b',
              padding: '10px 14px',
              borderRadius: '10px',
              fontWeight: 'bold',
              fontSize: '0.94rem',
              lineHeight: 1.55,
              boxShadow: '3px 3px 0px rgba(220, 38, 38, 0.16)'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px', fontSize: '1rem' }}>
              <span>🚨 本盤點單偵測到重複選取的物料（共 {duplicateInfo.duplicateGroups.length} 組）：</span>
            </div>
            <ul style={{ margin: '0 0 0 20px', padding: 0 }}>
              {duplicateInfo.duplicateGroups.map(group => (
                <li key={group.key}>
                  <span style={{ color: '#b91c1c' }}>{group.label}</span>
                  {' — '}
                  重複出現於 <strong>{group.itemKeys.map(k => `項目 #${k}`).join('、')}</strong>
                </li>
              ))}
            </ul>
          </div>
        )}

        {notice && duplicateInfo.duplicateGroups.length === 0 && (
          <div
            style={{
              backgroundColor: '#ffebee',
              border: '2px dashed var(--crayon-red)',
              color: '#c62828',
              padding: '8px 12px',
              borderRadius: '8px',
              fontWeight: 'bold'
            }}
          >
            ⚠️ {notice}
          </div>
        )}

        {/* Item Rows List */}
        <div
          style={{
            flex: 1,
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
            paddingRight: '4px',
            paddingBottom: '8px'
          }}
        >
          {Array.from({ length: rowCount }, (_, idx) => {
            const itemNum = idx + 1;
            const itemKey = String(itemNum);
            const seqLabel = String(itemNum).padStart(3, '0');
            const row = rows[itemKey] || { materialCode: '', partName: '' };
            const hasValue = !!(row.materialCode.trim() || row.partName.trim());
            const dupEntry = duplicateInfo.duplicateMap[itemKey];
            const isDuplicate = !!dupEntry;
            const dupErrorId = `dup-material-error-${itemKey}`;

            return (
              <div
                key={itemKey}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '105px minmax(180px, 1fr) minmax(220px, 1.35fr) auto',
                  gap: '10px',
                  alignItems: 'center',
                  padding: '10px 12px',
                  borderRadius: '10px',
                  backgroundColor: isDuplicate ? '#fef2f2' : hasValue ? '#f0fdf4' : '#ffffff',
                  border: `2.5px solid ${isDuplicate ? '#dc2626' : hasValue ? 'var(--crayon-green)' : '#cbd5e1'}`,
                  boxShadow: isDuplicate ? '3px 3px 0px rgba(220, 38, 38, 0.2)' : 'none'
                }}
              >
                {/* Item Number Badge */}
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '3px' }}>
                  <span
                    style={{
                      display: 'inline-block',
                      backgroundColor: isDuplicate ? '#dc2626' : hasValue ? 'var(--crayon-green)' : 'var(--crayon-dark)',
                      color: isDuplicate ? 'white' : hasValue ? 'var(--crayon-dark)' : 'white',
                      border: '2px solid var(--crayon-dark)',
                      borderRadius: '12px',
                      padding: '2px 10px',
                      fontWeight: '900',
                      fontSize: '0.92rem',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    {isDuplicate ? `⚠️ 項目 #${itemNum}` : `項目 #${itemNum}`}
                  </span>
                  <span style={{ fontSize: '0.78rem', color: isDuplicate ? '#b91c1c' : '#64748b', fontWeight: 'bold', paddingLeft: '4px' }}>
                    序號 {seqLabel}
                  </span>
                </div>

                {/* Material Code Input (with keyword search) */}
                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 'bold', color: isDuplicate ? '#b91c1c' : '#0f766e', marginBottom: '3px' }}>
                    🔍 物料品號（關鍵字搜尋）
                  </label>
                  <input
                    ref={el => {
                      rowInputRefs.current[itemKey] = el;
                    }}
                    type="text"
                    className="doodle-input"
                    aria-invalid={isDuplicate ? 'true' : 'false'}
                    aria-describedby={isDuplicate ? dupErrorId : undefined}
                    style={{
                      padding: '6px 10px',
                      fontSize: '0.96rem',
                      backgroundColor: isDuplicate ? '#fff5f5' : 'white',
                      borderColor: isDuplicate ? '#dc2626' : undefined
                    }}
                    placeholder="輸入品號關鍵字..."
                    value={row.materialCode}
                    disabled={!canEdit}
                    onFocus={e => openDropdownForInput(itemKey, 'code', e.currentTarget)}
                    onChange={e => handleCodeChange(itemKey, e.target.value, e.currentTarget)}
                  />
                </div>

                {/* Material PartName Input (with keyword search) */}
                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 'bold', color: isDuplicate ? '#b91c1c' : '#4338ca', marginBottom: '3px' }}>
                    🔍 物料品名（自動帶出 / 關鍵字搜尋）
                  </label>
                  <input
                    type="text"
                    className="doodle-input"
                    aria-invalid={isDuplicate ? 'true' : 'false'}
                    aria-describedby={isDuplicate ? dupErrorId : undefined}
                    style={{
                      padding: '6px 10px',
                      fontSize: '0.96rem',
                      backgroundColor: isDuplicate ? '#fff5f5' : 'white',
                      borderColor: isDuplicate ? '#dc2626' : undefined
                    }}
                    placeholder="輸入品名關鍵字搜尋..."
                    value={row.partName}
                    disabled={!canEdit}
                    onFocus={e => openDropdownForInput(itemKey, 'partName', e.currentTarget)}
                    onChange={e => handlePartNameChange(itemKey, e.target.value, e.currentTarget)}
                  />
                  {isDuplicate && (
                    <div
                      id={dupErrorId}
                      style={{
                        marginTop: '4px',
                        fontSize: '0.8rem',
                        fontWeight: 'bold',
                        color: '#b91c1c'
                      }}
                    >
                      ⚠️ 重複物料：與項目 {dupEntry.otherItemKeys.map(k => `#${k}`).join('、')} 相同
                    </div>
                  )}
                </div>

                {/* Clear / HeadType Tag */}
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px' }}>
                  {row.headType && (
                    <span
                      style={{
                        display: 'inline-block',
                        backgroundColor: '#f3e8ff',
                        color: '#7e22ce',
                        border: '1.5px solid #d8b4fe',
                        borderRadius: '8px',
                        padding: '1px 8px',
                        fontSize: '0.78rem',
                        fontWeight: 'bold',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      {row.headType}
                    </span>
                  )}
                  {canEdit && hasValue && (
                    <button
                      type="button"
                      className="doodle-button"
                      style={{
                        padding: '3px 9px',
                        fontSize: '0.8rem',
                        minHeight: 'auto',
                        backgroundColor: '#fee2e2',
                        color: '#b91c1c',
                        borderColor: '#ef4444'
                      }}
                      onClick={() => handleClearRow(itemKey)}
                    >
                      清除
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Duplicate Confirmation Strip before Save */}
        {confirmDuplicateSave && duplicateInfo.duplicateGroups.length > 0 && (
          <div
            style={{
              backgroundColor: '#fff7ed',
              border: '2.5px solid #ea580c',
              borderRadius: '10px',
              padding: '10px 14px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '10px'
            }}
          >
            <div style={{ color: '#9a3412', fontWeight: 'bold', fontSize: '0.95rem' }}>
              ⚠️ 此盤點單仍有 {duplicateInfo.duplicateGroups.length} 組重複選取的物料，請確認是否仍要儲存？
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                className="doodle-button"
                style={{ backgroundColor: '#ffffff', color: '#9a3412', borderColor: '#ea580c', padding: '5px 12px', fontSize: '0.9rem' }}
                onClick={() => {
                  setConfirmDuplicateSave(false);
                  const firstDupKey = duplicateInfo.duplicateGroups[0]?.itemKeys[0];
                  if (firstDupKey) {
                    rowInputRefs.current[firstDupKey]?.focus();
                  }
                }}
              >
                返回修改
              </button>
              <button
                type="button"
                className="doodle-button danger"
                style={{ padding: '5px 12px', fontSize: '0.9rem' }}
                disabled={isSaving}
                onClick={executeSave}
              >
                {isSaving ? '儲存中...' : '確認仍要儲存'}
              </button>
            </div>
          </div>
        )}

        {/* Footer Actions */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '10px',
            borderTop: '2px dashed var(--crayon-dark)',
            paddingTop: '12px'
          }}
        >
          <div>
            {canEdit && (!ticket.itemCount || ticket.itemCount === 0) && (
              <button
                type="button"
                className="doodle-button"
                style={{ backgroundColor: 'var(--crayon-blue)', color: 'white', fontSize: '0.95rem', padding: '6px 14px' }}
                onClick={() => setRowCount(c => c + 1)}
              >
                ＋ 新增項目列
              </button>
            )}
          </div>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button type="button" className="doodle-button" style={{ backgroundColor: '#e2e8f0', color: 'var(--crayon-dark)' }} onClick={onClose}>
              {canEdit ? '取消' : '關閉'}
            </button>
            {canEdit && (
              <button
                type="button"
                className="doodle-button success"
                disabled={isSaving}
                onClick={handleSave}
              >
                {isSaving ? '儲存中...' : '💾 儲存物料對應'}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Portal Search Results Dropdown (never clipped by modal scroll container) */}
      {activeDropdown &&
        createPortal(
          <div
            ref={dropdownRef}
            className="doodle-border"
            style={{
              position: 'fixed',
              top: `${Math.min(activeDropdown.top, window.innerHeight - 260)}px`,
              left: `${activeDropdown.left}px`,
              width: `${activeDropdown.width}px`,
              maxHeight: '240px',
              overflowY: 'auto',
              backgroundColor: '#ffffff',
              zIndex: 25000,
              boxShadow: '6px 6px 0px rgba(44, 42, 41, 0.28)',
              padding: '6px'
            }}
          >
            <div
              style={{
                fontSize: '0.78rem',
                fontWeight: 'bold',
                color: '#64748b',
                padding: '4px 8px 6px',
                borderBottom: '1.5px dashed #cbd5e1',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}
            >
              <span>
                {activeDropdown.field === 'code' ? '📦 品號搜尋結果' : '🏷️ 品名搜尋結果'}（共 {dropdownResults.length} 筆）
              </span>
              <button
                type="button"
                onClick={() => setActiveDropdown(null)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#ef4444', fontWeight: 'bold' }}
              >
                ✕
              </button>
            </div>
            {dropdownResults.length === 0 ? (
              <div style={{ padding: '14px', textAlign: 'center', color: '#888', fontSize: '0.9rem' }}>
                查無符合的物料資料（仍可直接手動輸入儲存）
              </div>
            ) : (
              dropdownResults.map(mat => {
                const normCode = (mat.name || '').trim().toLowerCase();
                const normPart = (mat.partName || '').trim().toLowerCase();
                const otherSelected = (
                  normCode
                    ? duplicateInfo.usedByCode[normCode] || []
                    : normPart
                    ? duplicateInfo.usedByPartName[normPart] || []
                    : []
                ).filter(k => k !== activeDropdown.itemKey);
                const isAlreadySelected = otherSelected.length > 0;

                return (
                <div
                  key={mat.id || mat.name}
                  onMouseDown={e => {
                    e.preventDefault();
                    handleSelectMaterial(activeDropdown.itemKey, mat);
                  }}
                  style={{
                    padding: '8px 10px',
                    cursor: 'pointer',
                    borderBottom: '1px dashed #e2e8f0',
                    borderRadius: '6px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '3px',
                    backgroundColor: isAlreadySelected ? '#fff5f5' : 'transparent'
                  }}
                  onMouseEnter={e => {
                    e.currentTarget.style.backgroundColor = isAlreadySelected ? '#fee2e2' : '#fff9c4';
                  }}
                  onMouseLeave={e => {
                    e.currentTarget.style.backgroundColor = isAlreadySelected ? '#fff5f5' : 'transparent';
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span
                      style={{
                        display: 'inline-block',
                        backgroundColor: '#ccfbf1',
                        color: '#115e59',
                        border: '1.5px solid #5eead4',
                        padding: '1px 8px',
                        borderRadius: '6px',
                        fontWeight: 'bold',
                        fontSize: '0.88rem'
                      }}
                    >
                      {mat.name}
                    </span>
                    {isAlreadySelected && (
                      <span
                        style={{
                          display: 'inline-block',
                          backgroundColor: '#fee2e2',
                          color: '#b91c1c',
                          border: '1.5px solid #ef4444',
                          borderRadius: '6px',
                          padding: '1px 7px',
                          fontSize: '0.76rem',
                          fontWeight: 'bold'
                        }}
                      >
                        ⚠️ 已選於項目 {otherSelected.map(k => `#${k}`).join('、')}
                      </span>
                    )}
                    {mat.category && (
                      <span
                        style={{
                          display: 'inline-block',
                          backgroundColor: mat.category === 'TKW' ? '#dbeafe' : mat.category === '夾鉗' ? '#ffedd5' : '#f1f5f9',
                          color: mat.category === 'TKW' ? '#1d4ed8' : mat.category === '夾鉗' ? '#c2410c' : '#475569',
                          borderRadius: '6px',
                          padding: '1px 6px',
                          fontSize: '0.76rem',
                          fontWeight: 'bold'
                        }}
                      >
                        {mat.category}
                      </span>
                    )}
                    {mat.headType && (
                      <span
                        style={{
                          display: 'inline-block',
                          backgroundColor: '#f3e8ff',
                          color: '#7e22ce',
                          borderRadius: '6px',
                          padding: '1px 6px',
                          fontSize: '0.76rem',
                          fontWeight: 'bold'
                        }}
                      >
                        {mat.headType}
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: '0.9rem', fontWeight: 'bold', color: '#334155', wordBreak: 'break-word' }}>
                    {mat.partName || '(無品名)'}
                  </div>
                </div>
                );
              })
            )}
          </div>,
          document.body
        )}
    </div>,
    document.body
  );
}
