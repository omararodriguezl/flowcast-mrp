import { Menu, Sun, Moon, Globe, LogOut } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useThemeStore } from '../../stores/themeStore'
import { useAuthStore } from '../../stores/authStore'
import { supabase } from '../../lib/supabase'

interface NavbarProps {
  onMenuClick: () => void
  title?: string
}

export function Navbar({ onMenuClick, title }: NavbarProps) {
  const { t, i18n } = useTranslation()
  const { theme, toggleTheme } = useThemeStore()
  const { user, role } = useAuthStore()

  const toggleLang = () => {
    const next = i18n.language === 'en' ? 'es' : 'en'
    i18n.changeLanguage(next)
    localStorage.setItem('flowcast-lang', next)
  }

  const handleSignOut = async () => {
    await supabase.auth.signOut()
  }

  return (
    <header className="sticky top-0 z-30 flex items-center gap-3 px-4 py-3 bg-white dark:bg-[#080C18] border-b border-gray-200 dark:border-gray-800">
      <button
        onClick={onMenuClick}
        className="lg:hidden p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-500 dark:text-gray-400"
      >
        <Menu size={20} />
      </button>

      <div className="flex-1">
        {title && <h1 className="text-base font-semibold text-gray-900 dark:text-gray-100">{title}</h1>}
      </div>

      <div className="flex items-center gap-1">
        {/* Language toggle */}
        <button
          onClick={toggleLang}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
          title="Toggle language"
        >
          <Globe size={14} />
          {i18n.language.toUpperCase()}
        </button>

        {/* Theme toggle */}
        <button
          onClick={toggleTheme}
          className="p-2 rounded-lg text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
          title={theme === 'dark' ? t('settings.lightMode') : t('settings.darkMode')}
        >
          {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
        </button>

        {/* User info + sign out */}
        {user && (
          <div className="flex items-center gap-2 ml-1 pl-2 border-l border-gray-200 dark:border-gray-800">
            <div className="hidden md:block text-right">
              <p className="text-xs font-medium text-gray-700 dark:text-gray-300 leading-tight">
                {user.email?.split('@')[0]}
              </p>
              <p className="text-xs text-gray-400 dark:text-gray-600 leading-tight capitalize">{role}</p>
            </div>
            <button
              onClick={handleSignOut}
              className="p-1.5 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
              title={t('auth.signOut')}
            >
              <LogOut size={15} />
            </button>
          </div>
        )}
      </div>
    </header>
  )
}
