import { IconType } from 'react-icons'  // ← importa o tipo
import { LogoApp } from './logoApp'
import { ReactNode } from 'react'
import {FiActivity, FiArchive, FiBarChart2, FiBook, FiCheckSquare, FiFileText, FiGrid, FiList, FiPlusSquare, FiSettings} from 'react-icons/fi'
import { NavLink } from 'react-router-dom'
import { ButtonSideBar } from './ButtonSideBar'
import { ThemeToggle } from './ThemeToggle'
import {Lock} from "lucide-react";
import { usePermissoes } from '../hook/usePermissoes'

export interface OptionSide{
    key:string | number,
    value: string,
    icon: IconType
    onClick?: (item:OptionSide) =>void,
    status: 'active' | 'inactive' | 'locked'
}

export interface SideBarProps{
    options?: OptionSide[],
    optionActive?:number,
    switchCampaign?:(type:number)=>void,
    isMenuDefault:boolean,
    className?:string,
    children?: ReactNode
}
// Cores do menu vêm de --menu-* (src/index.css), uma por tema
const styleButton = 'flex items-center gap-3 px-3 py-2 rounded-xl mx-1 text-sm font-medium text-[color:var(--menu-item-text)] cursor-pointer transition-colors hover:bg-[color:var(--menu-item-hover)]';
const styleButtonActive = 'relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-[color:var(--menu-active-text)] bg-[color:var(--menu-active-bg)]'
export function SideBar({options,className,isMenuDefault,children,switchCampaign,optionActive }:SideBarProps){
    const { podeAcessar } = usePermissoes();
    function handleSelectOption(e:number){
        switchCampaign!(e)
    }
    return(        
         <div className={`${className}`}>

            {
                isMenuDefault  == true ? (
                    <>
                    <LogoApp/> 
                    <div className='w-full h-px bg-github-border '></div>
                    <div className='mt-4 w-full mb-10'>                        
                        <div className={'text-github-text-muted flex flex-col gap-2 pl-4'}>    
                           <h1 className='px-3 text-sm font-medium' >
                                <strong className='text-sm'>
                                     Menu Princial
                                </strong> 
                            </h1>
                            {optionActive === 2 ? (
                            <div className='flex flex-col gap-2'>
                                <NavLink
                                    className={({ isActive }) =>isActive ? styleButtonActive : styleButton}
                                    to={"farma"}
                                >
                                    <FiGrid className="w-[17px] h-[17px] shrink-0 opacity-70 group-[.active]:opacity-100 group-[.active]:text-[color:var(--menu-active-icon)]"/>
                                        Início
                                </NavLink>
                                <NavLink
                                    className={({ isActive }) =>isActive ? styleButtonActive : styleButton}
                                    to={"farma/inserir-campanha-dinamica"}
                                >
                                    <FiPlusSquare className="w-[17px] h-[17px] shrink-0"/>
                                        Inserir campanha dinâmica
                                </NavLink>
                                <NavLink
                                    className={({ isActive }) =>isActive ? styleButtonActive : styleButton}
                                    to={"farma/campanhas-mes"}
                                >
                                    <FiList className="w-[17px] h-[17px] shrink-0"/>
                                        Campanhas do mês
                                </NavLink>
                                <NavLink
                                    className={({ isActive }) =>isActive ? styleButtonActive : styleButton}
                                    to={"farma/validacao-campanhas"}
                                >
                                    <FiCheckSquare className="w-[17px] h-[17px] shrink-0"/>
                                        Validação de campanhas
                                </NavLink>
                                <NavLink
                                    className={({ isActive }) =>isActive ? styleButtonActive : styleButton}
                                    to={"farma/conferencia-relatorio"}
                                >
                                    <FiFileText className="w-[17px] h-[17px] shrink-0"/>
                                        Conferência com relatório
                                </NavLink>
                            </div>
                            ) : (
                            <div className=''>
                                 <NavLink 
                                    className={({ isActive }) =>isActive ? styleButtonActive : styleButton}                            
                                    to={"menu"}
                                >
                                    <FiGrid className="w-[17px] h-[17px] shrink-0 opacity-70 group-[.active]:opacity-100 group-[.active]:text-[color:var(--menu-active-icon)]"/>
                                        Início
                                </NavLink>
                                {podeAcessar("campaigns") && (
                                <NavLink 
                                    className={({ isActive }) =>isActive ? styleButtonActive : styleButton}                            
                                    to={"campaigns"}
                                >
                                    <FiActivity className="w-[17px] h-[17px] shrink-0 opacity-70 group-[.active]:opacity-100 group-[.active]:text-[color:var(--menu-active-icon)]"/>
                                        Campanhas Rodando                                                                
                                </NavLink>
                                )}
                                {podeAcessar("campaigns-advanced") && (
                                <NavLink 
                               className={({ isActive }) =>
                                    `${styleButton}
                                ${isActive ?  styleButtonActive : ''}`
                                    }                            
                                    to={"campaigns-advanced"}
                                >
                                    <FiBarChart2/>
                                    Relatório avançado                                                                                                            
                                </NavLink>
                                )}
                                {podeAcessar("campaigns-history") && (
                                <NavLink 
                                    className={({ isActive }) =>
                                        `${styleButton}
                                    ${isActive ?  styleButtonActive : ''}`}                            
                                        to={"campaigns-history"}
                                >
                                    <FiBook />
                                    Histórico de campanhas                                                                                                            
                                </NavLink>
                                )}
                                {podeAcessar("campaign-received") && (
                                <NavLink 
                                     className={({ isActive }) => `${styleButton} ${isActive ?  styleButtonActive : 'cursor-not-allowed'}`}   
                                    //  className={`flex items-center gap-3 px-3 py-2 rounded-xl  mx-1 text-sm font-medium text-slate-300 cursor-not-allowed bg-opacity-60`} 
                                     to={"campaign-received"}                                
                                    
                                    >
                                    <FiArchive />
                                    Campanhas Recebidas
                                </NavLink>
                                )}
                                {podeAcessar("params-general") && (
                                <NavLink 
                                    className={({ isActive }) => `${styleButton} ${isActive ?  styleButtonActive : 'cursor-not-allowed'}`}    
                                    // className={`flex items-center gap-3 px-3 py-2 rounded-xl  mx-1 text-sm font-medium text-slate-300 cursor-not-allowed bg-opacity-60`} 
                                     to={"params-general"}                                
                                    // className={` flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-[#5c5c74]  transition-colors hover:bg-[#f7f7fb]`}
                                    >
                                    <FiSettings  />                                    
                                         Parametros Comissão                                     
                                </NavLink>
                                )}
                            </div>
                            )}
                        </div>
                    </div>                                                             
                        <div className="flex flex-col  items-center my-auto mx-5">
                            <ul className="flex flex-col gap-3 w-full items-center">
                                {options!.map((e)=> 
                                    (
                                    <li key={e.key} className="w-full px-4">
                                        <ButtonSideBar title={e.value} typeButton={e.status} active={optionActive === e.key} onClick={()=> handleSelectOption(e.key as number)}>
                                            {
                                                e.status === 'locked' ?( <Lock size={20} color="#21262d"/>) :
                                                e.status === 'active' ?  ( <e.icon size={20} color="#fff"/>) : ""
                                            }                                        
                                        </ButtonSideBar>
                                        
                                    </li>                
                                    ))}
                            </ul>    
                        </div>
                        <div className="mt-auto mb-4 w-full flex flex-col items-center gap-3">
                            <ThemeToggle />
                            <span className='text-github-bg-hover text-sm'>@Created by rudineicts</span>
                        </div>
                    </>
                ):(
                    <>
                     {children}
                    </>
                )
            
            
            }

        </div>
        
    )
}