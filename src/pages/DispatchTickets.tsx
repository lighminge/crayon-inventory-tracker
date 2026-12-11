import { useState, useEffect } from 'react';
import { getPersonnel, addTicket, getWorkflows, getTickets, getTasks } from '../services/api';
import type { Personnel, Workflow, InventoryTicket, InventoryTask } from '../types';
import CrayonDatePicker from '../components/CrayonDatePicker';
import { triggerCrayonCelebration } from '../components/ThreeCelebrationBurst';
import { useAuth } from '../contexts/AuthContext';

export default function DispatchTickets() {
  const { hasPermission } = useAuth();
  const canEdit = hasPermission('dispatch', 'edit');

  const [personnel, setPersonnel] = useState<Personnel[]>([]);
  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [tickets, setTickets] = useState<InventoryTicket[]>([]);
  const [tasks, setTasks] = useState<InventoryTask[]>([]);
  
  // Settings State
  const [dispatchType, setDispatchType] = useState<'single' | 'multi'>('single');
  const [ticketType, setTicketType] = useState<'夾鉗' | 'TKW'>('夾鉗');
  const today = new Date().toISOString().split('T')[0];
  const [dispatchDate, setDispatchDate] = useState(today);
  const [selectedTaskId, setSelectedTaskId] = useState('');

  // Dispatch Modal State
  const [targetPerson, setTargetPerson] = useState<Personnel | null>(null);
  const [singleId, setSingleId] = useState('');
  const [singleItemCount, setSingleItemCount] = useState<number>(1);
  const [multiStartId, setMultiStartId] = useState('');
  const [multiEndId, setMultiEndId] = useState('');

  // Success Modal
  const [successMessage, setSuccessMessage] = useState('');

  // Personnel Sort State (預設：依未完成單數 由大到小)
  const [sortBy, setSortBy] = useState<'unfinished' | 'employeeId' | 'name'>('unfinished');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    const [allP, wData, tData, tasksData] = await Promise.all([getPersonnel(), getWorkflows(), getTickets(), getTasks()]);
    const inventoryStaff = allP.filter(p => (p.roles || []).includes('盤點'));
    setPersonnel(inventoryStaff);
    setWorkflows(wData.sort((a,b) => a.order - b.order));
    setTickets(tData);
    
    const now = new Date().getTime();
    // Only show active tasks (end date is >= today)
    setTasks(tasksData.filter(t => t.endDate >= now - (24*60*60*1000)));
  };

  const parseIdSuffix = (idStr: string) => {
    const match = idStr.match(/(\d+)$/);
    if (!match) return { prefix: idStr, num: NaN, suffixLen: 0 };
    const numStr = match[1];
    const prefix = idStr.slice(0, idStr.length - numStr.length);
    return { prefix, num: parseInt(numStr, 10), suffixLen: numStr.length };
  };

  const getUnfinishedCount = (personId: string) => {
    return tickets.filter(t => t.assigneeId === personId && !t.closeDate).length;
  };

  const sortedPersonnel = [...personnel].sort((a, b) => {
    const dir = sortOrder === 'asc' ? 1 : -1;
    if (sortBy === 'unfinished') {
      const countA = getUnfinishedCount(a.id);
      const countB = getUnfinishedCount(b.id);
      if (countA !== countB) {
        return (countA - countB) * dir;
      }
      const empA = (a.employeeId || '').trim();
      const empB = (b.employeeId || '').trim();
      if (empA !== empB) {
        return empA.localeCompare(empB, 'zh-TW', { numeric: true });
      }
      return (a.name || '').localeCompare(b.name || '', 'zh-TW');
    }
    if (sortBy === 'employeeId') {
      const empA = (a.employeeId || '').trim();
      const empB = (b.employeeId || '').trim();
      if (empA && !empB) return -1;
      if (!empA && empB) return 1;
      if (empA !== empB) {
        return empA.localeCompare(empB, 'zh-TW', { numeric: true }) * dir;
      }
      return (a.name || '').localeCompare(b.name || '', 'zh-TW') * dir;
    }
    return (a.name || '').localeCompare(b.name || '', 'zh-TW') * dir;
  });

  const handleOpenDispatchModal = (p: Personnel) => {
    setTargetPerson(p);
    setSingleId('');
    setMultiStartId('');
    setMultiEndId('');
    setSingleItemCount(1);
  };

  const getTaskStats = (taskId: string) => {
    const task = tasks.find(t => t.id === taskId);
    if (!task) return null;
    const openedItems = tickets.filter(t => t.taskId === taskId).reduce((sum, t) => sum + (t.itemCount || 0), 0);
    return { openedItems, totalItems: task.totalItemCount, remaining: task.totalItemCount - openedItems };
  };

  const getExistingIdWarning = () => {
    if (dispatchType === 'single') {
      if (!singleId) return null;
      const existing = tickets.find(t => t.id === singleId);
      if (existing) {
        const p = personnel.find(p => p.id === existing.assigneeId);
        return `已被分派給 ${p ? p.name : existing.assigneeId}`;
      }
    } else {
      if (!multiStartId || !multiEndId) return null;
      const start = parseIdSuffix(multiStartId);
      const end = parseIdSuffix(multiEndId);
      if (start.prefix !== end.prefix || isNaN(start.num) || isNaN(end.num) || start.num > end.num) return null;
      if (end.num - start.num > 100) return null; // Avoid heavy loop on typing
      
      for (let i = start.num; i <= end.num; i++) {
        const paddedNum = i.toString().padStart(start.suffixLen, '0');
        const testId = `${start.prefix}${paddedNum}`;
        const existing = tickets.find(t => t.id === testId);
        if (existing) {
          const p = personnel.find(p => p.id === existing.assigneeId);
          return `單號 ${testId} 已被分派給 ${p ? p.name : existing.assigneeId}`;
        }
      }
    }
    return null;
  };

  const handleDispatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetPerson) return;
    if (!dispatchDate) return alert('請選擇派送日期');

    const timestamp = new Date(dispatchDate).getTime();
    const idsToCreate: string[] = [];

    if (dispatchType === 'single') {
      if (!singleId) return alert('請輸入單據編號');
      if (singleItemCount <= 0) return alert('盤點項目數量必須大於 0');
      idsToCreate.push(singleId);
    } else {
      if (!multiStartId || !multiEndId) return alert('請輸入起迄編號');
      const start = parseIdSuffix(multiStartId);
      const end = parseIdSuffix(multiEndId);

      if (start.prefix !== end.prefix || isNaN(start.num) || isNaN(end.num) || start.num > end.num) {
        return alert('起迄編號格式不正確或無法對應 (請確保結尾為數字，且前綴相同，如: 260701 ~ 260705)');
      }

      for (let i = start.num; i <= end.num; i++) {
        const paddedNum = i.toString().padStart(start.suffixLen, '0');
        idsToCreate.push(`${start.prefix}${paddedNum}`);
      }
    }

    try {
      const firstStage = workflows.length > 0 ? workflows[0] : null;
      const initialStageDates: Record<string, number> = {};
      if (firstStage) {
        initialStageDates[firstStage.id] = timestamp;
      }

      for (const id of idsToCreate) {
        const newTicket: InventoryTicket = {
          id,
          title: id,
          ticketType,
          assigneeId: targetPerson.id,
          dispatchDate: timestamp,
          closeDate: null,
          stageDates: initialStageDates,
          totalProcessingDays: null
        };

        if (selectedTaskId) {
          newTicket.taskId = selectedTaskId;
        }

        if (dispatchType === 'single') {
          newTicket.itemCount = singleItemCount;
        }

        await addTicket(newTicket);
      }
      
      setSuccessMessage(`成功派送 ${idsToCreate.length} 筆盤點單給 ${targetPerson.name}！`);
      triggerCrayonCelebration(idsToCreate.length > 1 ? 'big' : 'normal');
      setTargetPerson(null);
      loadData(); // Refresh tickets to update unfinished counts
    } catch (err: any) {
      alert('派送失敗：' + err.message);
    }
  };

  return (
    <div>
      <h2 style={{ margin: 0, fontFamily: 'Caveat, cursive', fontSize: '2.5rem', color: 'var(--crayon-blue)' }}>📤 盤點單派送</h2>

      {/* 派送通用設定區 */}
      <div className="doodle-border" style={{ padding: '20px', marginBottom: '30px', backgroundColor: '#f0f8ff' }}>
        <h3 style={{ borderBottom: '2px dashed var(--crayon-dark)', paddingBottom: '10px', marginTop: 0 }}>⚙️ 通用派送設定</h3>
        <div style={{ display: 'flex', gap: '20px', marginTop: '15px', alignItems: 'center', flexWrap: 'wrap' }}>
          <div>
            <label style={{ fontWeight: 'bold', marginRight: '10px' }}>派送模式：</label>
            <select className="doodle-input" style={{ width: 'auto' }} value={dispatchType} onChange={e => setDispatchType(e.target.value as 'single' | 'multi')}>
              <option value="single">單筆派送</option>
              <option value="multi">多筆批次派送</option>
            </select>
          </div>
          <div>
            <label style={{ fontWeight: 'bold', marginRight: '10px' }}>派送日期：</label>
            <div style={{ display: 'inline-block', width: '150px' }}>
              <CrayonDatePicker value={dispatchDate} onChange={setDispatchDate} />
            </div>
          </div>
          <div>
            <label style={{ fontWeight: 'bold', marginRight: '10px' }}>盤點類型：</label>
            <select className="doodle-input" style={{ width: 'auto' }} value={ticketType} onChange={e => setTicketType(e.target.value as '夾鉗' | 'TKW')}>
              <option value="夾鉗">夾鉗</option>
              <option value="TKW">TKW</option>
            </select>
          </div>
          <div>
            <label style={{ fontWeight: 'bold', marginRight: '10px' }}>關聯任務 (預設)：</label>
            <select className="doodle-input" style={{ width: 'auto' }} value={selectedTaskId} onChange={e => {
              const newTaskId = e.target.value;
              setSelectedTaskId(newTaskId);
              if (newTaskId) {
                const tk = tasks.find(t => t.id === newTaskId);
                if (tk && tk.ticketType) {
                  setTicketType(tk.ticketType as any);
                }
              }
            }}>
              <option value="">-- 不指定任務 --</option>
              {tasks.map(t => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '15px', marginBottom: '20px' }}>
        <h3 style={{ margin: 0, color: 'var(--crayon-dark)' }}>👉 點選人員進行派送</h3>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <label style={{ fontWeight: 'bold', fontSize: '1rem', color: 'var(--crayon-dark)' }}>排序：</label>
          <select
            className="doodle-input"
            style={{ width: 'auto', backgroundColor: 'white', padding: '5px 10px', fontSize: '0.95rem' }}
            value={sortBy}
            onChange={e => setSortBy(e.target.value as 'unfinished' | 'employeeId' | 'name')}
          >
            <option value="unfinished">依未完成單數</option>
            <option value="employeeId">依工號</option>
            <option value="name">依姓名</option>
          </select>
          <select
            className="doodle-input"
            style={{ width: 'auto', backgroundColor: 'white', padding: '5px 10px', fontSize: '0.95rem' }}
            value={sortOrder}
            onChange={e => setSortOrder(e.target.value as 'asc' | 'desc')}
          >
            <option value="desc">由大到小</option>
            <option value="asc">由小到大</option>
          </select>
        </div>
      </div>

      {/* 人員卡片網格 */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '20px' }}>
        {sortedPersonnel.map(p => {
          const unfinished = getUnfinishedCount(p.id);
          return (
            <div 
              key={p.id} 
              className="doodle-border" 
              style={{ 
                padding: '20px', 
                backgroundColor: 'white',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                position: 'relative'
              }}
            >
              <div style={{ marginBottom: '15px' }}>
                <h3 style={{ margin: '0 0 5px 0', fontSize: '1.5rem', borderBottom: '2px solid var(--crayon-dark)', paddingBottom: '5px' }}>
                  👤 {p.name}
                </h3>
                <div style={{ color: '#555', fontSize: '1rem' }}>{p.title}</div>
              </div>

              {/* 未完成單據數量 (塗鴉標籤風格) */}
              <div style={{ 
                alignSelf: 'center',
                backgroundColor: unfinished > 0 ? '#ffebee' : '#e8f5e9',
                border: `3px solid ${unfinished > 0 ? 'var(--crayon-red)' : 'var(--crayon-green)'}`,
                borderRadius: '15px',
                padding: '10px 20px',
                marginBottom: '20px',
                transform: 'rotate(-2deg)',
                textAlign: 'center',
                boxShadow: '2px 2px 0px rgba(0,0,0,0.1)'
              }}>
                <div style={{ fontSize: '0.9rem', fontWeight: 'bold', color: '#555' }}>目前未完成</div>
                <div style={{ fontSize: '2.5rem', fontWeight: 'bold', color: unfinished > 0 ? 'var(--crayon-red)' : 'var(--crayon-green)', lineHeight: 1 }}>
                  {unfinished} <span style={{ fontSize: '1rem' }}>件</span>
                </div>
              </div>

              {canEdit && (
                <button 
                  className="doodle-button success" 
                  style={{ width: '100%', fontSize: '1.2rem', padding: '10px' }}
                  onClick={() => handleOpenDispatchModal(p)}
                >
                  📤 派送盤點單
                </button>
              )}
            </div>
          )
        })}
        {personnel.length === 0 && (
          <p style={{ color: '#888', gridColumn: '1 / -1' }}>目前沒有具備「盤點」職責的人員。請先至人員管理設定職責。</p>
        )}
      </div>

      {/* 輸入單號的派送 Modal */}
      {targetPerson && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
          <div className="doodle-border" style={{ padding: '30px', width: '100%', maxWidth: '400px', backgroundColor: 'var(--crayon-paper)', maxHeight: '90vh', overflowY: 'auto' }}>
            <h3 style={{ marginTop: 0, color: 'var(--crayon-blue)' }}>📤 派送給：{targetPerson.name}</h3>
            
            <div style={{ 
              backgroundColor: 'white', padding: '10px', borderRadius: '5px', 
              border: '1px dashed #ccc', marginBottom: '20px', fontSize: '0.9rem' 
            }}>
              <strong>目前派送模式：</strong> {dispatchType === 'single' ? '單筆派送' : '多筆批次派送'}
            </div>

            <form onSubmit={handleDispatch} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
              <div style={{ display: 'flex', gap: '15px' }}>
                <div style={{ flex: 1 }}>
                  <label style={{ fontWeight: 'bold', display: 'block', marginBottom: '5px' }}>派送日期：</label>
                  <CrayonDatePicker value={dispatchDate} onChange={setDispatchDate} />
                </div>
                <div style={{ flex: 1 }}>
                  <label style={{ fontWeight: 'bold' }}>盤點類型：</label>
                  <select className="doodle-input" value={ticketType} onChange={e => setTicketType(e.target.value as '夾鉗' | 'TKW')}>
                    <option value="夾鉗">夾鉗</option>
                    <option value="TKW">TKW</option>
                  </select>
                </div>
              </div>

              <div>
                <label style={{ fontWeight: 'bold', color: 'var(--crayon-dark)' }}>關聯盤點任務 (選填)：</label>
                <select className="doodle-input" value={selectedTaskId} onChange={e => {
                  const newTaskId = e.target.value;
                  setSelectedTaskId(newTaskId);
                  if (newTaskId) {
                    const tk = tasks.find(t => t.id === newTaskId);
                    if (tk && tk.ticketType) {
                      setTicketType(tk.ticketType as any);
                    }
                  }
                }}>
                  <option value="">-- 不指定任務 --</option>
                  {tasks.map(t => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                </select>
                {selectedTaskId && getTaskStats(selectedTaskId) && (
                  <div className="doodle-border" style={{ 
                    marginTop: '10px', 
                    padding: '10px', 
                    backgroundColor: '#e3f2fd', 
                    display: 'flex', 
                    flexDirection: 'column', 
                    gap: '5px',
                    border: '2px solid var(--crayon-blue)'
                  }}>
                    <div style={{ fontSize: '0.9rem', color: '#555', fontWeight: 'bold' }}>任務進度狀況：</div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '5px' }}>
                      <span style={{ fontSize: '1.1rem', fontWeight: 'bold', color: 'var(--crayon-dark)' }}>
                        已開立品項：
                        <span style={{ color: 'var(--crayon-blue)', fontSize: '1.4rem', margin: '0 5px' }}>{getTaskStats(selectedTaskId)?.openedItems}</span> 
                        / {getTaskStats(selectedTaskId)?.totalItems}
                      </span>
                      <span style={{ 
                        backgroundColor: 'white', 
                        padding: '3px 8px', 
                        borderRadius: '8px', 
                        border: '2px dashed var(--crayon-orange)', 
                        fontWeight: 'bold',
                        color: 'var(--crayon-orange)' 
                      }}>
                        剩餘: <span style={{ fontSize: '1.3rem', color: 'var(--crayon-red)', margin: '0 3px' }}>{getTaskStats(selectedTaskId)?.remaining}</span> 項
                      </span>
                    </div>
                  </div>
                )}
              </div>
              
              {dispatchType === 'single' ? (
                <>
                  <div>
                    <label style={{ fontWeight: 'bold' }}>輸入單筆盤點單號：</label>
                    <input className="doodle-input" placeholder="例如: 2607A1" required value={singleId} onChange={e => setSingleId(e.target.value)} />
                  </div>
                  <div>
                    <label style={{ fontWeight: 'bold' }}>盤點項目數量：</label>
                    <input type="number" min="1" className="doodle-input" required value={singleItemCount} onChange={e => setSingleItemCount(Number(e.target.value))} />
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label style={{ fontWeight: 'bold' }}>起始盤點單號：</label>
                    <input className="doodle-input" placeholder="例如: 260701" required value={multiStartId} onChange={e => setMultiStartId(e.target.value)} />
                  </div>
                  <div>
                    <label style={{ fontWeight: 'bold' }}>結束盤點單號：</label>
                    <input className="doodle-input" placeholder="例如: 260705" required value={multiEndId} onChange={e => setMultiEndId(e.target.value)} />
                  </div>
                  <div style={{ padding: '10px', backgroundColor: '#ffebee', borderRadius: '5px', border: '1px solid var(--crayon-red)', color: 'var(--crayon-red)', fontSize: '0.9rem', fontWeight: 'bold' }}>
                    ⚠️ 盤點項目數量不適用批次派送，請使用單筆派送以輸入數量。
                  </div>
                  <p style={{ fontSize: '0.85rem', color: '#666', fontStyle: 'italic', marginTop: 0 }}>* 系統將自動產生起迄區間內的所有連續編號單據。</p>
                </>
              )}

              {getExistingIdWarning() && (
                <div style={{ 
                  padding: '10px', backgroundColor: '#ffebee', border: '2px dashed var(--crayon-red)', 
                  borderRadius: '10px', color: 'var(--crayon-red)', fontWeight: 'bold', 
                  display: 'flex', alignItems: 'center', gap: '10px' 
                }}>
                  <span style={{ fontSize: '1.5rem' }}>⚠️</span> 
                  {getExistingIdWarning()}
                </div>
              )}

              {dispatchType === 'single' && selectedTaskId && getTaskStats(selectedTaskId) && singleItemCount > (getTaskStats(selectedTaskId)?.remaining || 0) && (
                <div style={{ 
                  padding: '10px', backgroundColor: '#fff3e0', border: '2px dashed var(--crayon-orange)', 
                  borderRadius: '10px', color: 'var(--crayon-orange)', fontWeight: 'bold', 
                  display: 'flex', alignItems: 'center', gap: '10px' 
                }}>
                  <span style={{ fontSize: '1.5rem' }}>🛑</span> 
                  超過剩餘可開立品項數！請確認數量。
                </div>
              )}

              <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
                <button 
                  type="submit" 
                  className="doodle-button success" 
                  style={{ flex: 1 }}
                  disabled={
                    Boolean(getExistingIdWarning()) || 
                    Boolean(dispatchType === 'single' && selectedTaskId && getTaskStats(selectedTaskId) && singleItemCount > ((getTaskStats(selectedTaskId)?.remaining) || 0))
                  }
                >
                  確認送出
                </button>
                <button type="button" className="doodle-button danger" style={{ flex: 1 }} onClick={() => setTargetPerson(null)}>取消</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 客製化成功視窗 */}
      {successMessage && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
          <div className="doodle-border" style={{ padding: '30px', width: '100%', maxWidth: '400px', backgroundColor: 'white', textAlign: 'center' }}>
            <div style={{ fontSize: '4rem', marginBottom: '10px' }}>🎉</div>
            <h3 style={{ color: 'var(--crayon-green)', fontSize: '2rem', marginTop: 0 }}>派送成功</h3>
            <p style={{ fontSize: '1.2rem', marginBottom: '25px', fontWeight: 'bold' }}>{successMessage}</p>
            <button className="doodle-button success" onClick={() => setSuccessMessage('')}>
              繼續派送
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
