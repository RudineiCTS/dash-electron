import { FiCheckSquare, FiFileText, FiList, FiPlusSquare } from "react-icons/fi";
import { NavCard } from "../components/shared/CardNavigation";

export function FarmaMenuHub() {
    return (
        <div className='flex flex-col items-center w-full h-full p-10 gap-10'>
            <div className="flex flex-col gap-2 w-full">
                <h1 className='text-xl text-nowrap mr-4 font-bold text-github-text'>Menu inicial</h1>
                <p className='text-gray-600 text-sm'>Compass sistema · Campanha Farma</p>
                <p className='text-gray-600 text-sm'>Escolha uma opção abaixo para navegar entre os menus ou escolha na barra lateral de acesso rápido.</p>
            </div>
            <div className="flex flex-col gap-10 w-full h-full">
                <div className="flex w-full">
                    <h1 className='text-xl text-nowrap mr-4 font-bold text-github-text'>Campanha Farma</h1>
                    <div className="h-0.5 w-full bg-other-border rounded-full mt-2"></div>
                </div>
                <div className="grid grid-cols-4 gap-4">
                    <NavCard to="/farma/inserir-campanha-dinamica" icon={FiPlusSquare} titulo="Inserir campanha dinâmica" categoria="Campanha Farma" descricao="Execute o script de apuração, confira o retorno e gere o INSERT do resultado" rodape="Acesse agora" />
                    <NavCard to="/farma/campanhas-mes" icon={FiList} titulo="Campanhas do mês" categoria="Campanha Farma" descricao="Veja as campanhas da competência e altere os dados direto na grid" rodape="Acesse agora" />
                    <NavCard to="/farma/validacao-campanhas" icon={FiCheckSquare} titulo="Validação de campanhas" categoria="Campanha Farma" descricao="Confira o resultado calculado de cada campanha e os pedidos que formaram o valor de cada vendedor" rodape="Acesse agora" />
                    <NavCard to="/farma/conferencia-relatorio" icon={FiFileText} titulo="Conferência com relatório" categoria="Campanha Farma" descricao="Envie o relatório mensal, escolha a campanha e compare os valores de cada participante com o sistema" rodape="Acesse agora" />
                </div>
            </div>
        </div>
    )
}
