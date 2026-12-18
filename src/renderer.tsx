/**
 * This file will automatically be loaded by vite and run in the "renderer" context.
 * To learn more about the differences between the "main" and the "renderer" context in
 * Electron, visit:
 *
 * https://electronjs.org/docs/tutorial/process-model
 *
 * By default, Node.js integration in this file is disabled. When enabling Node.js integration
 * in a renderer process, please be aware of potential security implications. You can read
 * more about security risks here:
 *
 * https://electronjs.org/docs/tutorial/security
 *
 * To enable Node.js integration in this file, open up `main.ts` and enable the `nodeIntegration`
 * flag:
 *
 * ```
 *  // Create the browser window.
 *  mainWindow = new BrowserWindow({
 *    width: 800,
 *    height: 600,
 *    webPreferences: {
 *      nodeIntegration: true
 *    }
 *  });
 * ```
 */

import { createRoot } from 'react-dom/client'
import { HashRouter, Routes, Route, Outlet } from 'react-router-dom'
import Home from './pages/Home'
import CampaignsActive from './pages/CampaingsActive'
import CampaignDetail from './pages/CampaignDetail'
import Layout from './pages/Layout'
import './index.css'
import CampaignsAdvanced from './pages/CampaignAdvanced'
import { ThemeProvider } from './context/ThemeContext'
import { UserProvider } from './context/UserContext'
import { CampaignsFilterProvider } from './context/CampaignsFilterContext'
import { CampaignHistory } from './pages/CampaignHistory'
import InitialScreen from './pages/InitialScreen'
import AppGate from './components/AppGate'
import { General } from './pages/General'
import { MenuHub } from './pages/MenuHub'
import { ParamTelesales } from './pages/ParamTelesales'
import { RotaProtegida } from './components/RotaProtegida'
import { FarmaMenuHub } from './pages/FarmaMenuHub'
import { FarmaInserirCampanhaDinamica } from './pages/FarmaInserirCampanhaDinamica'
import { FarmaCampanhasMes } from './pages/FarmaCampanhasMes'
import { FarmaValidacaoCampanhas } from './pages/FarmaValidacaoCampanhas'
import { FarmaConferenciaRelatorio } from './pages/FarmaConferenciaRelatorio'
import { CampanhasDinamicas } from './pages/CampanhasDinamicas'

function CampaignsFilterScope() {
  return (
    <CampaignsFilterProvider>
      <Outlet />
    </CampaignsFilterProvider>
  )
}

createRoot(document.getElementById('app')!).render(
  <ThemeProvider>
    <UserProvider>
      <AppGate>
        <HashRouter>
          <Routes>
            <Route path="/" element={<Layout />}>
              <Route index element={<InitialScreen />} />
              <Route element={<CampaignsFilterScope />}>
                <Route path="/campaigns" element={<RotaProtegida rota="campaigns"><CampaignsActive /></RotaProtegida>} />
                <Route path="/campaigns/details/:id" element={<RotaProtegida rota="campaigns"><CampaignDetail /></RotaProtegida>} />
              </Route>
              <Route path="campaigns-advanced" element={<RotaProtegida rota="campaigns-advanced"><CampaignsAdvanced /></RotaProtegida>} />
              <Route path="campaigns-history" element={<RotaProtegida rota="campaigns-history"><CampaignHistory /></RotaProtegida>} />
              <Route path="campaign-received" element={<RotaProtegida rota="campaign-received"><Home /></RotaProtegida>} />
              <Route path={"params-general"} element={<RotaProtegida rota="params-general"><General/></RotaProtegida>}/>
              <Route path={"params-telesales"} element={<RotaProtegida rota="params-telesales"><ParamTelesales/></RotaProtegida>}/>
              <Route path={"campanhas-dinamicas"} element={<RotaProtegida rota="campanhas-dinamicas"><CampanhasDinamicas/></RotaProtegida>}/>
              <Route path="menu" element={<MenuHub />} />
              <Route path="farma" element={<FarmaMenuHub />} />
              <Route path="farma/inserir-campanha-dinamica" element={<FarmaInserirCampanhaDinamica />} />
              <Route path="farma/campanhas-mes" element={<FarmaCampanhasMes />} />
              <Route path="farma/validacao-campanhas" element={<FarmaValidacaoCampanhas />} />
              <Route path="farma/conferencia-relatorio" element={<FarmaConferenciaRelatorio />} />
            </Route>
          </Routes>
        </HashRouter>
      </AppGate>
    </UserProvider>
  </ThemeProvider>
)

// const root = createRoot(document.getElementById('app'))
// root.render(<Home />)