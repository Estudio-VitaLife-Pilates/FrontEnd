import axios from "axios";

const URL_BASE = "/api";

const cliente = axios.create({
  baseURL: URL_BASE,
  withCredentials: true, // envia o cookie httpOnly de autenticação em toda requisição
  withXSRFToken: true, // lê o cookie XSRF-TOKEN e manda de volta no header X-XSRF-TOKEN (proteção CSRF do backend)
  xsrfCookieName: "XSRF-TOKEN",
  xsrfHeaderName: "X-XSRF-TOKEN",
  headers: {
    "Content-Type": "application/json",
  },
});

async function requisitar(promessa) {
  try {
    const resposta = await promessa;
    return resposta.data;
  } catch (erro) {
    const dados = erro.response?.data;
    // Só usa o corpo do erro se for texto de verdade — a API às vezes responde
    // com um objeto sem campo "message" (ex.: erro sem handler específico),
    // e isso não pode virar a string "[object Object]" na tela do usuário.
    const mensagem =
      (typeof dados?.message === "string" && dados.message) ||
      (typeof dados === "string" && dados) ||
      erro.message;

    const erroTratado = new Error(mensagem || "Erro na requisição", { cause: erro });
    erroTratado.status = erro.response?.status ?? null; // null = sem resposta (rede/servidor fora do ar)
    throw erroTratado;
  }
}

export const api = {
  get: (caminho, config) => requisitar(cliente.get(caminho, config)),
  post: (caminho, corpo) => requisitar(cliente.post(caminho, corpo)),
  put: (caminho, corpo) => requisitar(cliente.put(caminho, corpo)),
  patch: (caminho, corpo) => requisitar(cliente.patch(caminho, corpo)),
  remover: (caminho) => requisitar(cliente.delete(caminho)),
};
