import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Sun, Moon } from 'lucide-react'
import { useThemeStore } from '../stores/themeStore'
import { Card, CardHeader } from '../components/ui/Card'
import { Input, Select } from '../components/ui/Input'
import { Button } from '../components/ui/Button'
import { toast } from '../components/ui/Toast'

export function SettingsPage() {
  const { t, i18n } = useTranslation()
  const { theme, setTheme } = useThemeStore()

  const [companyName, setCompanyName] = useState(localStorage.getItem('fc-company') || 'My Company')
  const [currency, setCurrency] = useState(localStorage.getItem('fc-currency') || 'USD')
  const [weekStart, setWeekStart] = useState(localStorage.getItem('fc-weekstart') || 'monday')
  const [defaultWindow, setDefaultWindow] = useState(localStorage.getItem('fc-window') || '12w')

  const saveGeneral = () => {
    localStorage.setItem('fc-company', companyName)
    localStorage.setItem('fc-currency', currency)
    localStorage.setItem('fc-weekstart', weekStart)
    localStorage.setItem('fc-window', defaultWindow)
    toast.success('Settings saved')
  }

  const toggleLang = (lang: string) => {
    i18n.changeLanguage(lang)
    localStorage.setItem('flowcast-lang', lang)
  }

  return (
    <div className="space-y-4 max-w-2xl">
      {/* General Settings */}
      <Card>
        <CardHeader title={t('settings.title')} subtitle="Application configuration" />
        <div className="p-4 space-y-3">
          <Input label={t('settings.company')} value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
          <Select label={t('settings.currency')} value={currency} onChange={(e) => setCurrency(e.target.value)}>
            <option value="USD">USD — US Dollar</option>
            <option value="EUR">EUR — Euro</option>
            <option value="MXN">MXN — Mexican Peso</option>
            <option value="CAD">CAD — Canadian Dollar</option>
          </Select>
          <Select label={t('settings.weekStart')} value={weekStart} onChange={(e) => setWeekStart(e.target.value)}>
            <option value="monday">Monday</option>
            <option value="sunday">Sunday</option>
          </Select>
          <Select label={t('settings.defaultWindow')} value={defaultWindow} onChange={(e) => setDefaultWindow(e.target.value)}>
            <option value="4w">4 Weeks</option>
            <option value="8w">8 Weeks</option>
            <option value="12w">12 Weeks (Default)</option>
            <option value="6m">6 Months</option>
            <option value="12m">12 Months</option>
          </Select>
          <div className="flex justify-end pt-2">
            <Button variant="primary" onClick={saveGeneral}>Save Settings</Button>
          </div>
        </div>
      </Card>

      {/* Theme */}
      <Card>
        <CardHeader title={t('settings.theme')} />
        <div className="p-4 flex gap-3">
          <button
            onClick={() => setTheme('dark')}
            className={`flex-1 flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all ${theme === 'dark' ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20' : 'border-gray-200 dark:border-gray-800 hover:border-gray-300 dark:hover:border-gray-700'}`}
          >
            <Moon size={24} className={theme === 'dark' ? 'text-blue-600 dark:text-blue-400' : 'text-gray-400'} />
            <span className={`text-sm font-medium ${theme === 'dark' ? 'text-blue-600 dark:text-blue-400' : 'text-gray-600 dark:text-gray-400'}`}>
              {t('settings.darkMode')}
            </span>
          </button>
          <button
            onClick={() => setTheme('light')}
            className={`flex-1 flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all ${theme === 'light' ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20' : 'border-gray-200 dark:border-gray-800 hover:border-gray-300 dark:hover:border-gray-700'}`}
          >
            <Sun size={24} className={theme === 'light' ? 'text-blue-600 dark:text-blue-400' : 'text-gray-400'} />
            <span className={`text-sm font-medium ${theme === 'light' ? 'text-blue-600 dark:text-blue-400' : 'text-gray-600 dark:text-gray-400'}`}>
              {t('settings.lightMode')}
            </span>
          </button>
        </div>
      </Card>

      {/* Language */}
      <Card>
        <CardHeader title={t('settings.language')} />
        <div className="p-4 flex gap-3">
          {(['en', 'es'] as const).map((lang) => (
            <button
              key={lang}
              onClick={() => toggleLang(lang)}
              className={`flex-1 flex flex-col items-center gap-1 p-4 rounded-xl border-2 transition-all ${i18n.language === lang ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20' : 'border-gray-200 dark:border-gray-800'}`}
            >
              <span className="text-2xl">{lang === 'en' ? '🇺🇸' : '🇲🇽'}</span>
              <span className={`text-sm font-medium ${i18n.language === lang ? 'text-blue-600 dark:text-blue-400' : 'text-gray-600 dark:text-gray-400'}`}>
                {lang === 'en' ? 'English' : 'Español'}
              </span>
            </button>
          ))}
        </div>
      </Card>
    </div>
  )
}
