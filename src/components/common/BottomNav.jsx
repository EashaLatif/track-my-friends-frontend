import { useNavigate, useLocation } from 'react-router-dom'
import { MdMap, MdPeople, MdNotifications, MdHistory, MdPerson } from 'react-icons/md'
import './BottomNav.css'

const tabs = [
  { path: '/map',           icon: MdMap,           label: 'Map'          },
  { path: '/friends',       icon: MdPeople,         label: 'Friends'      },
  { path: '/notifications', icon: MdNotifications,  label: 'Notification' },
  { path: '/location',      icon: MdHistory,        label: 'Location'     },
  { path: '/profile',       icon: MdPerson,         label: 'Profile'      },
]

const BottomNav = () => {
  const navigate  = useNavigate()
  const location  = useLocation()

  return (
    <div className="bottom-nav">
      {tabs.map(({ path, icon: Icon, label }) => (
        <div
          key={path}
          className={`nav-item ${location.pathname === path ? 'active' : ''}`}
          onClick={() => navigate(path)}
        >
          <Icon size={22} />
          <span>{label}</span>
        </div>
      ))}
    </div>
  )
}

export default BottomNav