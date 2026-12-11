import React, { useState, useEffect } from 'react';
import type { InventoryTicket, Personnel } from '../types';
import { updateTicket } from '../services/api';
import CrayonDatePicker from './CrayonDatePicker';

interface Props {
  ticket: InventoryTicket;
  onUpdate: () => void;
  canEdit: boolean;
  personnel: Personnel[];
}

export default function RecountPanel({ ticket, onUpdate, canEdit, personnel }: Props) {
  const [hasRecount, setHasRecount] = useState(!!ticket.hasRecount);
  const [recountItems, setRecountItems] = useState<Record<string, string>>(ticket.recountItems || {});
  const [totalRecountDate, setTotalRecountDate] = useState<string>(ticket.totalRecountCompletionDate || '');
  const [recountAssigneeId, setRecountAssigneeId] = useState<string>(ticket.recountAssigneeId || '');
  const [isSaving, setIsSaving] = useState(false);
  const [systemAlert, setSystemAlert] = useState<string | null>(null);

  useEffect(() => {
    setHasRecount(!!ticket.hasRecount);
    setRecountItems(ticket.recountItems || {});
    setTotalRecountDate(ticket.totalRecountCompletionDate || '');
    setRecountAssigneeId(ticket.recountAssigneeId || '');
  }, [ticket]);

  const checkedKeys = Object.keys(recountItems);
  const completedCount = checkedKeys.filter(k => !!recountItems[k]).length;
  const allCheckedCompleted = checkedKeys.length > 0 && completedCount === checkedKeys.length;
  const isMainLocked = checkedKeys.length > 0 && !allCheckedCompleted;

  const maxDate = checkedKeys.reduce((max, k) => {
    const d = recountItems[k];
    if (!d) return max;
    if (!max) return d;
    return d > max ? d : max;
  }, '');

  const handleSave = async (newHasRecount: boolean, newItems: Record<string, string>, newTotalDate: string, newAssigneeId: string) => {
    if (!canEdit) return;
    setIsSaving(true);
    try {
      await updateTicket(ticket.id, {
        hasRecount: newHasRecount,
        recountItems: newItems,
        totalRecountCompletionDate: newTotalDate,
        recountAssigneeId: newAssigneeId
      });
      onUpdate();
    } catch (e) {
      console.error(e);
      setSystemAlert('儲存失敗');
    } finally {
      setIsSaving(false);
    }
  };

  const updateItemsAndTotalDate = (newItems: Record<string, string>) => {
    setRecountItems(newItems);
    const newCheckedKeys = Object.keys(newItems);
    const newCompletedCount = newCheckedKeys.filter(k => !!newItems[k]).length;
    const newAllCompleted = newCheckedKeys.length > 0 && newCompletedCount === newCheckedKeys.length;
    
    let newTotalDate = totalRecountDate;
    if (newAllCompleted) {
      const newMaxDate = newCheckedKeys.reduce((max, k) => {
        const d = newItems[k];
        if (!d) return max;
        if (!max) return d;
        return d > max ? d : max;
      }, '');
      newTotalDate = newMaxDate;
      setTotalRecountDate(newMaxDate);
    } else if (newCheckedKeys.length === 0) {
      newTotalDate = '';
      setTotalRecountDate('');
    }
    return newTotalDate;
  };

  const toggleHasRecount = (e: React.ChangeEvent<HTMLInputElement>) => {
    const checked = e.target.checked;
    setHasRecount(checked);
    handleSave(checked, recountItems, totalRecountDate, recountAssigneeId);
  };

  const toggleItem = (itemNum: number) => {
    const key = String(itemNum);
    const newItems = { ...recountItems };
    if (newItems[key] !== undefined) {
      delete newItems[key];
    } else {
      newItems[key] = ''; // Check, empty date
    }
    const newTotalDate = updateItemsAndTotalDate(newItems);
    handleSave(hasRecount, newItems, newTotalDate, recountAssigneeId);
  };

  const handleDateChange = (itemNum: number, date: string) => {
    const key = String(itemNum);
    const newItems = { ...recountItems, [key]: date };
    const newTotalDate = updateItemsAndTotalDate(newItems);
    handleSave(hasRecount, newItems, newTotalDate, recountAssigneeId);
  };

  const handleTotalDateChange = (date: string) => {
    if (date && maxDate && date < maxDate) {
      setSystemAlert(`整體完成日期不能早於最晚的項目完成日 (${maxDate})`);
      return;
    }
    setTotalRecountDate(date);
    handleSave(hasRecount, recountItems, date, recountAssigneeId);
  };
  
  const handleAssigneeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    setRecountAssigneeId(val);
    handleSave(hasRecount, recountItems, totalRecountDate, val);
  };

  if (!canEdit && !ticket.hasRecount) return null;

  const itemCount = ticket.itemCount || 0;

  return (
    <div style={{ marginTop: '20px', padding: '15px', backgroundColor: '#fff8e1', borderRadius: '10px', border: '2px dashed var(--crayon-orange)', position: 'relative' }}>
      {systemAlert && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div className="doodle-border" style={{ padding: '30px', width: '100%', maxWidth: '400px', backgroundColor: 'white', textAlign: 'center' }}>
            <p style={{ fontSize: '1.2rem', fontWeight: 'bold' }}>{systemAlert}</p>
            <div style={{ marginTop: '25px' }}>
              <button className="doodle-button" onClick={() => setSystemAlert(null)}>確定</button>
            </div>
          </div>
        </div>
      )}
      
      <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '15px' }}>
        <label style={{ display: 'flex', alignItems: 'center', cursor: (canEdit && !isMainLocked) ? 'pointer' : 'default', fontWeight: 'bold', fontSize: '1.1rem', color: 'var(--crayon-orange)' }}>
          <input 
            type="checkbox" 
            checked={hasRecount} 
            onChange={toggleHasRecount} 
            disabled={!canEdit || isSaving || isMainLocked}
            style={{ width: '20px', height: '20px', marginRight: '10px', accentColor: 'var(--crayon-orange)' }}
            title={isMainLocked ? "請先完成所有已選取的複盤項目，或取消選取" : ""}
          />
          🔍 複盤項目 
          {checkedKeys.length > 0 && (
             <span style={{ marginLeft: '10px', fontSize: '1rem', color: 'var(--crayon-dark)', backgroundColor: '#ffecb3', padding: '2px 8px', borderRadius: '5px', border: '1px solid var(--crayon-orange)' }}>
               (已選: {checkedKeys.length} 項 / 已完成: {completedCount} 項)
             </span>
          )}
        </label>
        
        {hasRecount && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginLeft: 'auto' }}>
            <span style={{ fontWeight: 'bold' }}>複盤人員：</span>
            <select 
              className="doodle-input" 
              style={{ padding: '5px', fontSize: '1rem', width: '150px' }}
              value={recountAssigneeId}
              onChange={handleAssigneeChange}
              disabled={!canEdit || isSaving}
            >
              <option value="">- 請選擇人員 -</option>
              {personnel.filter(p => (p.roles || []).includes('盤點')).map(p => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
        )}
        
        {isSaving && <span style={{ fontSize: '0.9rem', color: '#888', fontWeight: 'normal', width: '100%', marginTop: '5px' }}>(儲存中...)</span>}
      </div>

      {hasRecount && (
        <div style={{ marginTop: '15px' }}>
          {itemCount === 0 ? (
            <div style={{ color: '#888', fontStyle: 'italic' }}>此盤點單尚未設定項目數量，無法勾選明細。</div>
          ) : (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '15px' }}>
              {Array.from({ length: itemCount }).map((_, idx) => {
                const itemNum = idx + 1;
                const key = String(itemNum);
                const paddedKey = String(itemNum).padStart(3, '0');
                const isChecked = recountItems[key] !== undefined;
                const itemDate = recountItems[key] || '';
                const mappedMat = ticket.itemMaterials?.[key] || ticket.itemMaterials?.[paddedKey];

                return (
                  <div key={itemNum} style={{ 
                    display: 'flex', flexDirection: 'column', gap: '8px', 
                    padding: '10px', borderRadius: '8px', 
                    backgroundColor: isChecked ? '#e8f5e9' : '#fff',
                    border: `2px solid ${isChecked ? 'var(--crayon-green)' : '#ccc'}`,
                    width: mappedMat ? '230px' : '185px'
                  }}>
                    <label style={{ display: 'flex', alignItems: 'center', cursor: canEdit ? 'pointer' : 'default', fontWeight: 'bold', color: isChecked ? 'var(--crayon-dark)' : '#666' }}>
                      <input 
                        type="checkbox" 
                        checked={isChecked}
                        onChange={() => canEdit && toggleItem(itemNum)}
                        disabled={!canEdit || isSaving}
                        style={{ marginRight: '8px', width: '18px', height: '18px', accentColor: 'var(--crayon-green)' }}
                      />
                      項目 #{itemNum}
                    </label>
                    {mappedMat && (mappedMat.materialCode || mappedMat.partName) && (
                      <div style={{
                        backgroundColor: '#f8fafc',
                        border: '1.5px dashed #94a3b8',
                        borderRadius: '8px',
                        padding: '6px 8px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '4px'
                      }}>
                        {mappedMat.materialCode && (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap' }}>
                            <span style={{
                              display: 'inline-block',
                              backgroundColor: '#ccfbf1',
                              color: '#115e59',
                              border: '1.5px solid #5eead4',
                              padding: '1px 7px',
                              borderRadius: '6px',
                              fontWeight: 'bold',
                              fontSize: '0.82rem',
                              wordBreak: 'break-all'
                            }}>
                              📦 {mappedMat.materialCode}
                            </span>
                            {mappedMat.headType && (
                              <span style={{
                                display: 'inline-block',
                                backgroundColor: '#f3e8ff',
                                color: '#7e22ce',
                                border: '1px solid #d8b4fe',
                                padding: '1px 6px',
                                borderRadius: '6px',
                                fontWeight: 'bold',
                                fontSize: '0.76rem'
                              }}>
                                {mappedMat.headType}
                              </span>
                            )}
                          </div>
                        )}
                        {mappedMat.partName && (
                          <div style={{
                            fontSize: '0.84rem',
                            fontWeight: 'bold',
                            color: '#3730a3',
                            lineHeight: 1.35,
                            wordBreak: 'break-word'
                          }}>
                            {mappedMat.partName}
                          </div>
                        )}
                      </div>
                    )}
                    {isChecked && (
                      <div style={{ width: '100%' }}>
                        <CrayonDatePicker 
                           value={itemDate}
                           onChange={(val) => canEdit && handleDateChange(itemNum, val)}
                           disabled={!canEdit || isSaving}
                           placeholder="選擇完成日"
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {allCheckedCompleted && (
            <div style={{ marginTop: '20px', paddingTop: '15px', borderTop: '2px dashed #ccc', display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <span style={{ fontWeight: 'bold', fontSize: '1.1rem', color: 'var(--crayon-green)' }}>✅ 整體複盤完成日期：</span>
              <div style={{ width: '180px' }}>
                <CrayonDatePicker 
                  value={totalRecountDate}
                  onChange={handleTotalDateChange}
                  disabled={!canEdit || isSaving}
                  placeholder="選擇整體完成日"
                />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
