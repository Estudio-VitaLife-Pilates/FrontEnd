import { api } from "./api";

export function listarAlunos() {
  return api.get("/alunos");
}

export function listarAlunosDetalhado() {
  return api.get("/alunos/details");
}

export function listarAlunosDetalhadoPaginado(pagina = 0, tamanho = 10, filtros = {}) {
  return api.get("/alunos", {
    params: {
      page: pagina,
      size: tamanho,
      busca: filtros.busca || undefined,
      status: filtros.status || undefined,
      ids: filtros.ids && filtros.ids.length > 0 ? filtros.ids : undefined,
    },
  });
}

export function obterContagemAlunos() {
  return api.get("/alunos/contagem");
}

export function buscarAlunoPorId(id) {
  return api.get(`/alunos/${id}`);
}

export function buscarAlunoDetalhadoPorId(id) {
  return api.get(`/alunos/${id}/details`);
}

export function cadastrarAluno(aluno) {
  return api.post("/alunos", aluno);
}

export function editarAluno(id, aluno) {
  return api.put(`/alunos/${id}`, aluno);
}

export function inativarAluno(id) {
  return api.remover(`/alunos/${id}`);
}

export function reativarAluno(id) {
  return api.patch(`/alunos/${id}/reativar`);
}

export function associarPlano(alunoId, planoId) {
  return api.post(`/alunos/planos/${alunoId}/${planoId}`);
}

export function desativarPlanoDoAluno(alunoId, planoId, alunoPlanoId) {
  return api.remover(`/alunos/planos/${alunoId}/${planoId}/${alunoPlanoId}/desativar`);
}
