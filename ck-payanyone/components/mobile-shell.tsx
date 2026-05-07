interface MobileShellProps {
  children: React.ReactNode
  statusBarColor?: string   // default: white for auth pages
  statusBarDark?: boolean   // true = white text/icons (for dark status bars)
}

// iPhone 15 Pro screen: 393×852px logical, with status bar (50px) + home indicator (34px)
// Leaving 768px for the scrollable app content area
const SCREEN_HEIGHT = 852
const STATUS_BAR_H = 50
const HOME_INDICATOR_H = 34
const CONTENT_H = SCREEN_HEIGHT - STATUS_BAR_H - HOME_INDICATOR_H  // 768px

export function MobileShell({ children, statusBarColor = '#fff', statusBarDark = false }: MobileShellProps) {
  const iconColor = statusBarDark ? '#fff' : '#000'

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: '#0f172a',
      backgroundImage: 'radial-gradient(ellipse at 60% 20%, #1e3a5f 0%, #0f172a 70%)',
      padding: '32px 16px',
    }}>
      {/* iPhone frame — fixed size, never grows */}
      <div style={{
        position: 'relative',
        width: '393px',
        flexShrink: 0,
      }}>
        {/* Outer shell */}
        <div style={{
          borderRadius: '54px',
          background: 'linear-gradient(145deg, #2a2a2a, #1a1a1a)',
          padding: '12px',
          boxShadow: `
            0 0 0 1px #3a3a3a,
            0 30px 80px rgba(0,0,0,0.8),
            0 10px 30px rgba(0,0,0,0.5),
            inset 0 1px 0 rgba(255,255,255,0.08)
          `,
        }}>
          {/* Screen bezel */}
          <div style={{
            borderRadius: '44px',
            overflow: 'hidden',
            background: '#000',
            position: 'relative',
            height: `${SCREEN_HEIGHT}px`,  // fixed total screen height
            display: 'flex',
            flexDirection: 'column',
          }}>
            {/* Status bar — fixed, never scrolls */}
            <div style={{
              height: `${STATUS_BAR_H}px`,
              flexShrink: 0,
              background: statusBarColor,
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'space-between',
              padding: '0 24px 8px',
              fontSize: '12px',
              fontWeight: 600,
              color: iconColor,
              position: 'relative',
              zIndex: 10,
            }}>
              {/* Dynamic island */}
              <div style={{
                position: 'absolute',
                top: '12px',
                left: '50%',
                transform: 'translateX(-50%)',
                width: '120px',
                height: '34px',
                background: '#000',
                borderRadius: '20px',
              }} />
              <span style={{ zIndex: 1 }}>9:41</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', zIndex: 1 }}>
                {/* Signal bars */}
                <svg width="17" height="12" viewBox="0 0 17 12" fill="none">
                  <rect x="0" y="5" width="3" height="7" rx="1" fill={iconColor} />
                  <rect x="4.5" y="3" width="3" height="9" rx="1" fill={iconColor} />
                  <rect x="9" y="1" width="3" height="11" rx="1" fill={iconColor} />
                  <rect x="13.5" y="0" width="3" height="12" rx="1" fill={iconColor} opacity="0.3" />
                </svg>
                {/* WiFi */}
                <svg width="16" height="12" viewBox="0 0 16 12" fill={iconColor}>
                  <path d="M8 9.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zm0-3.5a6 6 0 0 1 4.24 1.76l-1.42 1.42A4 4 0 0 0 8 8a4 4 0 0 0-2.83 1.17L3.76 7.75A6 6 0 0 1 8 6zm0-4a9.97 9.97 0 0 1 7.07 2.93L13.65 6.35A8 8 0 0 0 8 4a8 8 0 0 0-5.66 2.34L.93 4.93A9.97 9.97 0 0 1 8 2z"/>
                </svg>
                {/* Battery */}
                <svg width="25" height="12" viewBox="0 0 25 12" fill="none">
                  <rect x="0.5" y="0.5" width="21" height="11" rx="3.5" stroke={iconColor} strokeOpacity="0.35"/>
                  <rect x="2" y="2" width="16" height="8" rx="2" fill={iconColor}/>
                  <path d="M23 4v4a2 2 0 0 0 0-4z" fill={iconColor} fillOpacity="0.4"/>
                </svg>
              </div>
            </div>

            {/* App content — scrollable, fixed height */}
            <div style={{
              flex: 1,
              height: `${CONTENT_H}px`,
              backgroundColor: 'var(--ck-bg)',
              overflowY: 'auto',
              overflowX: 'hidden',
              // Hide scrollbar but keep scrolling
              scrollbarWidth: 'none',
              msOverflowStyle: 'none' as React.CSSProperties['msOverflowStyle'],
            }}>
              {children}
            </div>

            {/* Home indicator — fixed, never scrolls */}
            <div style={{
              height: `${HOME_INDICATOR_H}px`,
              flexShrink: 0,
              background: statusBarColor,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}>
              <div style={{
                width: '134px',
                height: '5px',
                background: iconColor,
                borderRadius: '3px',
                opacity: 0.2,
              }} />
            </div>
          </div>
        </div>

        {/* Side buttons */}
        <div style={{ position: 'absolute', left: '-14px', top: '120px', width: '4px', height: '36px', background: '#2a2a2a', borderRadius: '2px 0 0 2px', boxShadow: '-2px 0 4px rgba(0,0,0,0.4)' }} />
        <div style={{ position: 'absolute', left: '-14px', top: '168px', width: '4px', height: '36px', background: '#2a2a2a', borderRadius: '2px 0 0 2px', boxShadow: '-2px 0 4px rgba(0,0,0,0.4)' }} />
        <div style={{ position: 'absolute', left: '-14px', top: '80px', width: '4px', height: '28px', background: '#2a2a2a', borderRadius: '2px 0 0 2px', boxShadow: '-2px 0 4px rgba(0,0,0,0.4)' }} />
        <div style={{ position: 'absolute', right: '-14px', top: '140px', width: '4px', height: '68px', background: '#2a2a2a', borderRadius: '0 2px 2px 0', boxShadow: '2px 0 4px rgba(0,0,0,0.4)' }} />
      </div>
    </div>
  )
}
