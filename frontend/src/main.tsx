import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { CssBaseline, ThemeProvider, createTheme } from '@mui/material'
import App from './App'
import './styles.css'

const queryClient = new QueryClient()
const theme = createTheme({
  palette: { primary: { main: '#1b5e55' }, secondary: { main: '#d97732' }, background: { default: '#f4f1ea' } },
  typography: { fontFamily: 'Georgia, serif', h1: { fontWeight: 700 }, h2: { fontWeight: 700 } },
  shape: { borderRadius: 6 },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode><QueryClientProvider client={queryClient}><ThemeProvider theme={theme}><CssBaseline /><App /></ThemeProvider></QueryClientProvider></StrictMode>,
)
