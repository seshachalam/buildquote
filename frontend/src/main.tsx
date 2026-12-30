import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { CssBaseline, ThemeProvider, createTheme } from '@mui/material'
import App from './App'
import './styles.css'

const queryClient = new QueryClient()
const theme = createTheme({
  palette: {
    primary: { main: '#173b68', dark: '#102d50', light: '#e8f2fb' },
    secondary: { main: '#1384b8', dark: '#0d6794', light: '#e5f5fc' },
    background: { default: '#f3f6fa', paper: '#ffffff' },
    text: { primary: '#1b2d42', secondary: '#617286' },
  },
  typography: {
    fontFamily: '"Segoe UI", Arial, sans-serif',
    h1: { fontWeight: 700 },
    h2: { fontWeight: 700 },
    button: { textTransform: 'none', fontWeight: 600 },
  },
  shape: { borderRadius: 10 },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode><QueryClientProvider client={queryClient}><ThemeProvider theme={theme}><CssBaseline /><App /></ThemeProvider></QueryClientProvider></StrictMode>,
)
