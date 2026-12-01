import { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';

interface CrayonDatePickerProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  compact?: boolean;
}

export default function CrayonDatePicker({ value, onChange, placeholder = '選擇日期', disabled = false, compact = false }: CrayonDatePickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [popupPos, setPopupPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const [currentMonth, setCurrentMonth] = useState(() => {
    const d = value ? new Date(value) : new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  
  const containerRef = useRef<HTMLDivElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);

  const updatePosition = useCallback(() => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const popupWidth = 272;
    const popupHeight = 350;
    let top = rect.bottom + 6;
    let left = rect.left;

    if (top + popupHeight > window.innerHeight - 10 && rect.top - popupHeight - 6 > 10) {
      top = rect.top - popupHeight - 6;
    } else if (top + popupHeight > window.innerHeight - 10) {
      top = Math.max(10, window.innerHeight - popupHeight - 10);
    }

    if (left + popupWidth > window.innerWidth - 10) {
      left = Math.max(10, window.innerWidth - popupWidth - 10);
    }

    setPopupPos({ top, left });
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        containerRef.current &&
        !containerRef.current.contains(target) &&
        (!popupRef.current || !popupRef.current.contains(target))
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    updatePosition();
    window.addEventListener('scroll', updatePosition, true);
    window.addEventListener('resize', updatePosition);
    return () => {
      window.removeEventListener('scroll', updatePosition, true);
      window.removeEventListener('resize', updatePosition);
    };
  }, [isOpen, updatePosition]);

  // Update current month when value changes
  useEffect(() => {
    if (value && !isOpen) {
      const d = new Date(value);
      setCurrentMonth(new Date(d.getFullYear(), d.getMonth(), 1));
    }
  }, [value, isOpen]);

  const handlePrevMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1));
  };

  const handleDateClick = (day: number) => {
    const d = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), day);
    // Adjust for local timezone offset to get correct YYYY-MM-DD
    const tzoffset = (new Date()).getTimezoneOffset() * 60000;
    const localISOTime = (new Date(d.getTime() - tzoffset)).toISOString().slice(0, 10);
    onChange(localISOTime);
    setIsOpen(false);
  };

  // Calendar logic
  const daysInMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0).getDate();
  const firstDayOfMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1).getDay();
  
  const days = [];
  for (let i = 0; i < firstDayOfMonth; i++) {
    days.push(null);
  }
  for (let i = 1; i <= daysInMonth; i++) {
    days.push(i);
  }

  const weekDays = ['日', '一', '二', '三', '四', '五', '六'];

  return (
    <div ref={containerRef} style={{ position: 'relative', display: 'inline-block', width: '100%' }}>
      <div 
        className="doodle-input" 
        style={{ 
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          cursor: disabled ? 'not-allowed' : 'pointer',
          padding: compact ? '3px 6px' : '8px 12px',
          border: '2px solid var(--crayon-dark)',
          borderRadius: compact ? '6px' : '10px',
          backgroundColor: disabled ? '#f0f0f0' : 'white',
          opacity: disabled ? 0.7 : 1,
          boxShadow: disabled ? 'none' : (compact ? '1px 1px 0 var(--crayon-dark)' : '3px 3px 0 var(--crayon-dark)'),
          fontFamily: "'Caveat', 'Noto Sans TC', sans-serif",
          fontSize: compact ? '0.85rem' : '1.1rem',
          whiteSpace: 'nowrap',
          gap: '4px'
        }}
        onClick={() => {
          if (!disabled) {
            if (!isOpen) updatePosition();
            setIsOpen(!isOpen);
          }
        }}
      >
        <span style={{ color: value ? '#000' : '#888', overflow: 'hidden', textOverflow: 'ellipsis' }}>{value || placeholder}</span>
        <span style={{ fontSize: compact ? '0.8rem' : '1rem' }}>📅</span>
      </div>

      {isOpen && createPortal(
        <div 
          ref={popupRef}
          className="doodle-border"
          style={{
            position: 'fixed',
            top: `${popupPos.top}px`,
            left: `${popupPos.left}px`,
            zIndex: 20000,
            backgroundColor: 'var(--crayon-paper)',
            padding: '15px',
            width: '272px',
            boxShadow: '6px 6px 0px rgba(44, 42, 41, 0.25)'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', padding: '6px 8px', backgroundColor: 'var(--crayon-yellow)', border: '2px dashed var(--crayon-dark)', borderRadius: '10px' }}>
            <button 
              type="button"
              className="doodle-button" 
              style={{ padding: '2px 9px', minHeight: '28px', fontSize: '0.95rem', backgroundColor: 'white', color: 'var(--crayon-dark)', textShadow: 'none' }} 
              onClick={(e) => { e.preventDefault(); handlePrevMonth(); }}
            >
              &lt;
            </button>
            <div style={{ fontWeight: 'bold', fontSize: '1.1rem', color: 'var(--crayon-dark)' }}>
              🖍️ {currentMonth.getFullYear()}年 {currentMonth.getMonth() + 1}月
            </div>
            <button 
              type="button"
              className="doodle-button" 
              style={{ padding: '2px 9px', minHeight: '28px', fontSize: '0.95rem', backgroundColor: 'white', color: 'var(--crayon-dark)', textShadow: 'none' }} 
              onClick={(e) => { e.preventDefault(); handleNextMonth(); }}
            >
              &gt;
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '5px', textAlign: 'center', marginBottom: '6px', paddingBottom: '4px', borderBottom: '1.5px dashed rgba(44,42,41,0.2)' }}>
            {weekDays.map((wd, i) => (
              <div key={wd} style={{ fontWeight: 'bold', fontSize: '0.9rem', color: i === 0 ? 'var(--crayon-red)' : i === 6 ? 'var(--crayon-blue)' : 'var(--crayon-dark)' }}>{wd}</div>
            ))}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '5px' }}>
            {days.map((day, idx) => {
              if (!day) return <div key={`empty-${idx}`} />;
              
              const currentDateStr = `${currentMonth.getFullYear()}-${String(currentMonth.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
              const isSelected = value === currentDateStr;
              const isToday = new Date().toISOString().split('T')[0] === currentDateStr;

              return (
                <div 
                  key={day}
                  onClick={() => handleDateClick(day)}
                  style={{
                    padding: '7px 0',
                    textAlign: 'center',
                    cursor: 'pointer',
                    borderRadius: '52% 48% 50% 50% / 48% 52% 48% 52%',
                    fontWeight: isSelected || isToday ? 'bold' : 'normal',
                    backgroundColor: isSelected ? 'var(--crayon-orange)' : (isToday ? '#fff1a8' : 'transparent'),
                    color: isSelected ? 'white' : 'var(--crayon-dark)',
                    border: isSelected ? '2px solid var(--crayon-dark)' : (isToday ? '2px dashed var(--crayon-orange)' : '1px solid transparent'),
                    transition: 'all 0.16s',
                    fontSize: '0.95rem'
                  }}
                  onMouseEnter={e => {
                    if (!isSelected) e.currentTarget.style.backgroundColor = '#f5ebd6';
                  }}
                  onMouseLeave={e => {
                    if (!isSelected) e.currentTarget.style.backgroundColor = isToday ? '#fff1a8' : 'transparent';
                  }}
                >
                  {day}
                </div>
              );
            })}
          </div>
          
          <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', marginTop: '14px' }}>
             <button 
                type="button"
                className="doodle-button success" 
                style={{ padding: '4px 12px', fontSize: '0.85rem', minHeight: '28px' }}
                onClick={(e) => {
                  e.preventDefault();
                  const now = new Date();
                  const tzoffset = now.getTimezoneOffset() * 60000;
                  const todayStr = new Date(now.getTime() - tzoffset).toISOString().slice(0, 10);
                  onChange(todayStr);
                  setIsOpen(false);
                }}
             >
               📍 今天
             </button>
             <button 
                type="button"
                className="doodle-button danger" 
                style={{ padding: '4px 12px', fontSize: '0.85rem', minHeight: '28px' }}
                onClick={(e) => { e.preventDefault(); onChange(''); setIsOpen(false); }}
             >
               清除日期
             </button>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
