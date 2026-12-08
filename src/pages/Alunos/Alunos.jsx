import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import styles from "./Alunos.module.css";
import { Navbar } from "../../components/Navbar/Navbar";
import {
  cadastrarAluno,
  listarAlunosDetalhadoPaginado,
  obterContagemAlunos,
} from "../../api/alunos";
import { listarAlunosDaTurma, listarTurmas } from "../../api/turmas";
import { listarAlunosAguardandoReagendamento } from "../../api/aulas";
import { buscarEnderecoPorCep } from "../../api/cep";
import {
  FiPlus,
  FiSearch,
  FiPhone,
  FiChevronRight,
  FiClock,
} from "react-icons/fi";

const NOMES_DIA_CURTO = {
  SEGUNDA: "Seg",
  TERCA: "Ter",
  QUARTA: "Qua",
  QUINTA: "Qui",
  SEXTA: "Sex",
  SABADO: "Sáb",
  DOMINGO: "Dom",
};

function formatarHorarioCurto(diaSemana, horaInicio) {
  const dia = NOMES_DIA_CURTO[diaSemana] ?? diaSemana;
  const [hora] = (horaInicio ?? "00:00").split(":");
  return `${dia}, ${hora}h`;
}

function formatarData(data) {
  if (!data) return "—";

  const [ano, mes, dia] = data.split("-");
  return `${dia}/${mes}`;
}

const FORM_VAZIO = {
  nome: "",
  telefone: "",
  cpf: "",
  email: "",
  dataNascimento: "",
  fichaAnamnese: "",
  cep: "",
  logradouro: "",
  bairro: "",
  cidade: "",
  estado: "",
  numero: "",
  complemento: "",
};

export default function Alunos() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  // Dados dos alunos
  const [alunos, setAlunos] = useState([]);
  const [turmasPorAluno, setTurmasPorAluno] = useState({});
  const [idsAguardandoReagendamento, setIdsAguardandoReagendamento] = useState([]);

  // Estados de carregamento e erro
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState(null);

  // Estados dos filtros
  const [busca, setBusca] = useState("");
  const [buscaDebounced, setBuscaDebounced] = useState("");
  const [filtroStatus, setFiltroStatus] = useState(searchParams.get("status") ?? "");

  // Estados da paginação
  const [pagina, setPagina] = useState(0);
  const [totalPaginas, setTotalPaginas] = useState(0);
  const [totalRegistros, setTotalRegistros] = useState(0);

  // Contagem geral de alunos (independente de página/filtro)
  const [contagem, setContagem] = useState({ total: 0, ativos: 0, inativos: 0 });

  const tamanhoPagina = 10;

  // Estados do modal de cadastro
  const [modalAberto, setModalAberto] = useState(false);
  const [form, setForm] = useState(FORM_VAZIO);
  const [enviando, setEnviando] = useState(false);
  const [consultandoCep, setConsultandoCep] = useState(false);
  const [erroCep, setErroCep] = useState(null);
  const [cepValido, setCepValido] = useState(false);

  // Carrega alunos e turmas da página solicitada
  function carregarTudo(paginaAtual = pagina, buscaAtual = buscaDebounced, statusAtual = filtroStatus) {
    setCarregando(true);
    setErro(null);

    listarAlunosAguardandoReagendamento().then((idsAguardando) => {
      const idsAguardandoAtual = idsAguardando ?? [];
      setIdsAguardandoReagendamento(idsAguardandoAtual);

      Promise.all([
        listarAlunosDetalhadoPaginado(paginaAtual, tamanhoPagina, {
          busca: buscaAtual,
          status: statusAtual,
          ids: statusAtual === "AGUARDANDO_REAGENDAMENTO" ? idsAguardandoAtual : undefined,
        }),
        listarTurmas(),
      ])
      .then(([respostaAlunos, dadosTurmas]) => {

        // Aceita resposta Axios ou dados já tratados pelo api.js
        const dadosPaginados = respostaAlunos?.data ?? respostaAlunos;

        // Aceita tanto um array quanto a resposta paginada do Spring.
        const alunosDaPagina = Array.isArray(dadosPaginados)
          ? dadosPaginados
          : Array.isArray(dadosPaginados?.content)
            ? dadosPaginados.content
            : [];

        return Promise.all(
          dadosTurmas.map((turma) =>
            listarAlunosDaTurma(turma.id).then((detalhe) => ({
              turma,
              alunos: (detalhe?.alunos ?? []).filter((a) => a.alunoTurmaAtivo),
            }))
          )
        ).then((porTurma) => {
          const mapa = {};

          for (const { turma, alunos: alunosDaTurma } of porTurma) {
            const rotulo = formatarHorarioCurto(
              turma.diaSemana,
              turma.horaInicio
            );

            for (const aluno of alunosDaTurma) {
              if (!mapa[aluno.id]) {
                mapa[aluno.id] = [];
              }

              mapa[aluno.id].push(rotulo);
            }
          }

          setTurmasPorAluno(mapa);
          setAlunos(alunosDaPagina);

          setTotalPaginas(
            Array.isArray(dadosPaginados)
              ? 1
              : dadosPaginados?.totalPages ?? 0
          );

          setTotalRegistros(
            Array.isArray(dadosPaginados)
              ? dadosPaginados.length
              : dadosPaginados?.totalElements ?? 0
          );
        });
      })
      .catch(() => {
        setErro("Não foi possível carregar os alunos.");
      })
      .finally(() => {
        setCarregando(false);
      });
    });
  }

  // Aguarda o usuário parar de digitar antes de disparar a busca
  useEffect(() => {
    const temporizador = setTimeout(() => {
      setBuscaDebounced(busca);
    }, 400);

    return () => clearTimeout(temporizador);
  }, [busca]);

  // Volta para a primeira página sempre que o filtro mudar
  useEffect(() => {
    setPagina(0);
  }, [buscaDebounced, filtroStatus]);

  // Recarrega os dados sempre que a página ou os filtros mudarem
  useEffect(() => {
    carregarTudo(pagina, buscaDebounced, filtroStatus);
  }, [pagina, buscaDebounced, filtroStatus]);

  // Contagem geral de alunos (ativos/inativos/total no sistema, não só na página atual)
  useEffect(() => {
    obterContagemAlunos()
      .then((resposta) => {
        const dados = resposta?.data ?? resposta;
        setContagem({
          total: dados?.total ?? 0,
          ativos: dados?.ativos ?? 0,
          inativos: dados?.inativos ?? 0,
        });
      })
      .catch(() => {});
  }, [alunos]);

  const alunosFiltrados = alunos;

  // Indicadores
  const totalAlunos = contagem.total;
  const totalAtivos = contagem.ativos;
  const totalInativos = contagem.inativos;

  // Modal de cadastro
  function abrirModal() {
    setForm(FORM_VAZIO);
    setModalAberto(true);
  }

  function fecharModal() {
    setModalAberto(false);
  }

  function setValorCampo(campo) {
    return (event) =>
      setForm((atual) => ({
        ...atual,
        [campo]: event.target.value,
      }));
  }

  async function consultarCep() {
    setErroCep(null);
    setCepValido(false);
    const cepLimpo = String(form.cep || "").replace(/\D/g, "");
    if (cepLimpo.length !== 8) {
      setErroCep("Informe um CEP válido com 8 dígitos.");
      return;
    }
    setConsultandoCep(true);
    try {
      const endereco = await buscarEnderecoPorCep(cepLimpo);
      setForm((atual) => ({
        ...atual,
        cep: endereco.cep,
        logradouro: endereco.logradouro,
        bairro: endereco.bairro,
        cidade: endereco.cidade,
        estado: endereco.estado,
        complemento: endereco.complemento || atual.complemento,
      }));
      setCepValido(true);
    } catch (e) {
      setErroCep(e.message || "CEP inválido.");
      setCepValido(false);
    } finally {
      setConsultandoCep(false);
    }
  }

  // Cadastro de aluno
  function executarCadastro(event) {
    event.preventDefault();
    setEnviando(true);

    const temEndereco = [form.cep, form.logradouro, form.bairro, form.cidade, form.estado, form.numero, form.complemento]
      .some((v) => String(v || "").trim() !== "");

    cadastrarAluno({
      nome: form.nome,
      telefone: form.telefone || null,
      cpf: form.cpf || null,
      email: form.email || null,
      dataNascimento: form.dataNascimento || null,
      fichaAnamnese: form.fichaAnamnese || null,
      endereco: temEndereco ? {
        cep: form.cep || null,
        logradouro: form.logradouro || null,
        bairro: form.bairro || null,
        cidade: form.cidade || null,
        estado: form.estado || null,
        numero: form.numero || null,
        complemento: form.complemento || null,
      } : null,
    })
      .then(() => {
        fecharModal();
        carregarTudo(pagina);
      })
      .catch(() => {
        setErro("Não foi possível cadastrar o aluno.");
      })
      .finally(() => {
        setEnviando(false);
      });
  }

  // Navegação da paginação
  function paginaAnterior() {
    setPagina((atual) => Math.max(0, atual - 1));
  }

  function proximaPagina() {
    setPagina((atual) =>
      Math.min(totalPaginas - 1, atual + 1)
    );
  }

  return (
    <div className={styles["pagina-alunos"]}>
      <Navbar />

      <div className={styles.conteudo}>
        {/* Cabeçalho */}
        <div className={styles["cabecalho-pagina"]}>
          <div>
            <span className={styles["etiqueta-gestao"]}>
              Gestão
            </span>

            <h1 className={styles["titulo-pagina"]}>
              Alunos
            </h1>
          </div>

          <button
            className={styles["botao-cadastrar"]}
            onClick={abrirModal}
          >
            <FiPlus size={16} />
            Cadastrar
          </button>
        </div>

        {/* Mensagem de erro */}
        {erro && (
          <p className={styles["mensagem-erro"]}>
            {erro}
          </p>
        )}

        {/* Conteúdo principal */}
        {carregando ? (
          <p className={styles["mensagem-info"]}>
            Carregando alunos…
          </p>
        ) : (
          <>
            {/* Indicadores */}
            <div className={styles["grade-kpi"]}>
              <div
                className={styles["cartao-kpi-destaque"]}
                title="Total de alunos cadastrados no sistema, ativos ou não."
              >
                <span className={styles["rotulo-kpi"]}>
                  Total de alunos
                </span>

                <span className={styles["valor-kpi"]}>
                  {totalAlunos}
                </span>

                <span className={styles["legenda-kpi"]}>
                  cadastrados no sistema
                </span>
              </div>

              <div
                className={styles["cartao-kpi"]}
                title="Total de alunos com status ativo no sistema."
              >
                <span className={styles["rotulo-kpi"]}>
                  Alunos ativos
                </span>

                <span className={styles["valor-kpi"]}>
                  {totalAtivos}
                </span>

                <span className={styles["legenda-kpi"]}>
                  ativos no sistema
                </span>
              </div>

              <div
                className={styles["cartao-kpi"]}
                title="Total de alunos com status inativo no sistema."
              >
                <span className={styles["rotulo-kpi"]}>
                  Alunos inativos
                </span>

                <span className={styles["valor-kpi"]}>
                  {totalInativos}
                </span>

                <span className={styles["legenda-kpi"]}>
                  inativos no sistema
                </span>
              </div>
            </div>

            {/* Filtros */}
            <div className={styles["barra-filtros"]}>
              <div className={styles["grupo-campo-filtro"]}>
                <label
                  className={styles["rotulo-busca"]}
                  htmlFor="busca"
                >
                  Busca por nome ou telefone
                </label>

                <div className={styles["container-busca"]}>
                  <FiSearch
                    size={16}
                    className={styles["icone-busca"]}
                  />

                  <input
                    id="busca"
                    className={styles["input-busca"]}
                    placeholder="Ex: Bruno ou (11) 9..."
                    value={busca}
                    onChange={(e) => setBusca(e.target.value)}
                  />
                </div>
              </div>

              <div className={styles["grupo-campo-filtro-status"]}>
                <label
                  className={styles["rotulo-busca"]}
                  htmlFor="filtroStatus"
                >
                  Status
                </label>

                <select
                  id="filtroStatus"
                  className={styles["select-filtro"]}
                  value={filtroStatus}
                  onChange={(e) => {
                    const valor = e.target.value;
                    setFiltroStatus(valor);
                    setSearchParams(valor ? { status: valor } : {});
                  }}
                >
                  <option value="">Todos</option>
                  <option value="ATIVO">Ativo</option>
                  <option value="INATIVO">Inativo</option>
                  <option value="AGUARDANDO_REAGENDAMENTO">
                    Aguardando reagendamento ({idsAguardandoReagendamento.length})
                  </option>
                </select>
              </div>
            </div>

            {/* Tabela de alunos */}
            {alunosFiltrados.length === 0 ? (
              <p className={styles["mensagem-info"]}>
                Nenhum aluno encontrado.
              </p>
            ) : (
              <div className={styles["tabela-alunos"]}>
                <div className={styles["linha-cabecalho"]}>
                  <span>Nome / Telefone</span>
                  <span>Vencimento</span>
                  <span>Turma</span>
                  <span className={styles["coluna-status"]}>
                    Status
                  </span>
                </div>

                {alunosFiltrados.map((aluno) => {
                  const turmasDoAluno =
                    turmasPorAluno[aluno.id] ?? [];

                  const aguardandoReagendamento =
                    idsAguardandoReagendamento.includes(aluno.id);

                  return (
                    <div
                      className={styles["linha-aluno"]}
                      key={aluno.id}
                      onClick={() =>
                        navigate(`/alunos/${aluno.id}`)
                      }
                      style={{ cursor: "pointer" }}
                    >
                      <div className={styles["nome-com-avatar"]}>
                        <div className={styles["avatar-aluno"]}>
                          {(aluno.nome ?? "")
                            .charAt(0)
                            .toUpperCase()}
                        </div>

                        <div>
                          <p className={styles["nome-aluno"]}>
                            {aluno.nome}
                          </p>

                          <p className={styles["telefone-aluno"]}>
                            <FiPhone size={12} />
                            {aluno.telefone || "—"}
                          </p>
                        </div>
                      </div>

                      <span className={styles["vencimento-aluno"]}>
                        {aluno.vencimentoPlanoAtivo
                          ? formatarData(aluno.vencimentoPlanoAtivo)
                          : "—"}
                      </span>

                      <span className={styles["turma-aluno"]}>
                        {turmasDoAluno.length > 0
                          ? turmasDoAluno.join(" / ")
                          : "—"}
                      </span>

                      <div className={styles["coluna-status"]}>
                        {aguardandoReagendamento && (
                          <span
                            className={`${styles.badge} ${styles.badgeReagendamento}`}
                            title="Tem falta aguardando reagendamento"
                          >
                            <FiClock size={12} />
                            Reagendar
                          </span>
                        )}
                        <span
                          className={`${styles.badge} ${aluno.ativo
                            ? styles.badgeAtivo
                            : styles.badgeInativo
                            }`}
                        >
                          {aluno.ativo ? "Ativo" : "Inativo"}
                        </span>

                        <FiChevronRight
                          size={16}
                          className={styles["icone-seta"]}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Paginação */}
            {totalRegistros > 0 && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "16px",
                  marginTop: "24px",
                  marginBottom: "24px",
                }}
              >
                <button
                  type="button"
                  disabled={pagina === 0 || carregando}
                  onClick={paginaAnterior}
                  style={{
                    padding: "10px 18px",
                    border: "1px solid #d1d5db",
                    borderRadius: "8px",
                    backgroundColor: "#fff",
                    color: "#374151",
                    cursor:
                      pagina === 0 || carregando
                        ? "not-allowed"
                        : "pointer",
                    opacity:
                      pagina === 0 || carregando ? 0.5 : 1,
                  }}
                >
                  Anterior
                </button>

                <span style={{ fontSize: "14px", color: "#6b7280" }}>
                  Página {pagina + 1} de {totalPaginas}
                </span>

                <button
                  type="button"
                  disabled={
                    pagina + 1 >= totalPaginas || carregando
                  }
                  onClick={proximaPagina}
                  style={{
                    padding: "10px 18px",
                    border: "1px solid #d1d5db",
                    borderRadius: "8px",
                    backgroundColor: "#fff",
                    color: "#374151",
                    cursor:
                      pagina + 1 >= totalPaginas || carregando
                        ? "not-allowed"
                        : "pointer",
                    opacity:
                      pagina + 1 >= totalPaginas || carregando
                        ? 0.5
                        : 1,
                  }}
                >
                  Próxima
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Modal de cadastro */}
      {modalAberto && (
        <div
          className={styles["fundo-modal"]}
          onClick={fecharModal}
        >
          <div
            className={styles["caixa-modal"]}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className={styles["titulo-modal"]}>
              Cadastrar aluno
            </h2>

            <form onSubmit={executarCadastro}>
              <div className={styles["grupo-campo"]}>
                <label
                  className={styles["rotulo-campo"]}
                  htmlFor="nome"
                >
                  Nome completo
                </label>

                <input
                  id="nome"
                  className={styles["input-modal"]}
                  value={form.nome}
                  onChange={setValorCampo("nome")}
                  required
                />
              </div>

              <div className={styles["grupo-campo"]}>
                <label
                  className={styles["rotulo-campo"]}
                  htmlFor="telefone"
                >
                  Telefone
                </label>

                <input
                  id="telefone"
                  className={styles["input-modal"]}
                  placeholder="(11) 99999-9999"
                  value={form.telefone}
                  onChange={setValorCampo("telefone")}
                />
              </div>

              <div className={styles["grupo-campo"]}>
                <label
                  className={styles["rotulo-campo"]}
                  htmlFor="cpf"
                >
                  CPF
                </label>

                <input
                  id="cpf"
                  className={styles["input-modal"]}
                  placeholder="000.000.000-00"
                  value={form.cpf}
                  onChange={setValorCampo("cpf")}
                />
              </div>

              <div className={styles["grupo-campo"]}>
                <label
                  className={styles["rotulo-campo"]}
                  htmlFor="email"
                >
                  E-mail
                </label>

                <input
                  id="email"
                  type="email"
                  className={styles["input-modal"]}
                  value={form.email}
                  onChange={setValorCampo("email")}
                />
              </div>

              <div className={styles["grupo-campo"]}>
                <label
                  className={styles["rotulo-campo"]}
                  htmlFor="dataNascimento"
                >
                  Data de nascimento
                </label>

                <input
                  id="dataNascimento"
                  type="date"
                  className={styles["input-modal"]}
                  value={form.dataNascimento}
                  onChange={setValorCampo("dataNascimento")}
                />
              </div>

                            <div className={styles["grupo-campo"]}>
                <label className={styles["rotulo-campo"]} htmlFor="cep">CEP</label>
                <div style={{display:'flex', gap:'8px'}}>
                  <input id="cep" className={styles["input-modal"]} value={form.cep} onChange={setValorCampo("cep")} placeholder="00000-000" />
                  <button type="button" className={styles["botao-salvar"]} onClick={consultarCep} disabled={consultandoCep}>
                    {consultandoCep ? "Buscando..." : "Buscar CEP"}
                  </button>
                </div>
                {erroCep && <p className={styles["mensagem-erro"]}>{erroCep}</p>}
                {cepValido && <p style={{color:'green', marginTop:'4px'}}>CEP validado. Confira o endereço.</p>}
              </div>
              <div className={styles["grupo-campo"]}>
                <label className={styles["rotulo-campo"]} htmlFor="logradouro">Logradouro</label>
                <input id="logradouro" className={styles["input-modal"]} value={form.logradouro} onChange={setValorCampo("logradouro")} />
              </div>
              <div className={styles["grupo-campo"]}>
                <label className={styles["rotulo-campo"]} htmlFor="bairro">Bairro</label>
                <input id="bairro" className={styles["input-modal"]} value={form.bairro} onChange={setValorCampo("bairro")} />
              </div>
              <div className={styles["grupo-campo"]}>
                <label className={styles["rotulo-campo"]} htmlFor="cidade">Cidade</label>
                <input id="cidade" className={styles["input-modal"]} value={form.cidade} onChange={setValorCampo("cidade")} />
              </div>
              <div className={styles["grupo-campo"]}>
                <label className={styles["rotulo-campo"]} htmlFor="estado">Estado</label>
                <input id="estado" className={styles["input-modal"]} value={form.estado} onChange={setValorCampo("estado")} />
              </div>
              <div className={styles["grupo-campo"]}>
                <label className={styles["rotulo-campo"]} htmlFor="numero">Número</label>
                <input id="numero" className={styles["input-modal"]} value={form.numero} onChange={setValorCampo("numero")} />
              </div>
              <div className={styles["grupo-campo"]}>
                <label className={styles["rotulo-campo"]} htmlFor="complemento">Complemento</label>
                <input id="complemento" className={styles["input-modal"]} value={form.complemento} onChange={setValorCampo("complemento")} />
              </div>
<div className={styles["grupo-campo"]}>
                <label
                  className={styles["rotulo-campo"]}
                  htmlFor="fichaAnamnese"
                >
                  Ficha de anamnese
                </label>

                <textarea
                  id="fichaAnamnese"
                  className={styles["textarea-modal"]}
                  rows={3}
                  value={form.fichaAnamnese}
                  onChange={setValorCampo("fichaAnamnese")}
                />
              </div>

              <div className={styles["acoes-modal"]}>
                <button
                  type="button"
                  className={styles["botao-cancelar"]}
                  onClick={fecharModal}
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  className={styles["botao-salvar"]}
                  disabled={enviando}
                >
                  {enviando ? "Salvando…" : "Salvar"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}