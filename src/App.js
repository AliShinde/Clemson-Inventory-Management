import './App.css';
import MainPage from './components/MainPage.tsx';
import ViewForm from './components/ViewForm.tsx';
import HistoryPage from './components/HistoryPage.tsx';
import Header from './components/Header.tsx';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ThemeProvider, CssBaseline } from '@mui/material';
import theme from './theme.ts';

function App() {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <div className="App">
        <BrowserRouter>
          <Header />
          <Routes>
            <Route path='/' element={<MainPage />} />
            <Route path='/viewForm' element={<ViewForm />} />
            <Route path='/history' element={<HistoryPage />} />
          </Routes>
        </BrowserRouter>
      </div>
    </ThemeProvider>
  );
}

export default App;
