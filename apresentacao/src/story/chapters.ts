import { dev, lerp, range, seq, type Dev, type Shot, type V3 } from "../lib/math";
import type { AppState, ScreenKey } from "../lib/store";

/**
 * Roteiro da apresentação. Cada capítulo ocupa `len` alturas de tela de scroll e descreve,
 * em função do seu progresso local t (0..len), o enquadramento de câmera, a pose dos dois
 * dispositivos e o que cada tela mostra. O rig suaviza tudo e encadeia os capítulos.
 */
export type Lay = { portrait: boolean };
export type Chapter = {
  id: string;
  num: string;
  title: string;
  menu: string;
  len: number;
  shot: (t: number, lay: Lay, s: AppState) => Shot;
};

// ── Poses de referência ──────────────────────────────────────────────
const HIDE_L: Dev = dev([0, -2.2, -7], [0.6, -0.9, 0], 0.4, 0);
const HIDE_P: Dev = dev([3.4, -2.4, -6], [0.3, 0.9, 0], 0.4, 1);
const L_CENTER: Dev = dev([0, 0, 0]);
/** Close no notebook centralizado: câmera na normal da tela (tela inclinada ~12°). */
const LAPTOP_CLOSE = { cam: [0, 1.3, 3.0] as V3, look: [0, 0.49, -0.81] as V3, fit: 3.3 };

const base = (o: Partial<Shot>): Shot => ({
  cam: [0, 0.9, 8.2], look: [0, 0.2, 0], fit: 4.2,
  L: L_CENTER, P: HIDE_P, ls: "home", ps: "home", lsc: 0, psc: 0,
  ...o,
});

/** Notebook e celular lado a lado (ou empilhados em tela vertical). */
const compare = (lay: Lay, o: Partial<Shot> = {}): Shot =>
  lay.portrait
    ? base({ cam: [0, 0.2, 11], look: [0, -0.3, 0], fit: 3.6,
        L: dev([0, 0.9, -0.4], [0.05, 0.12, 0]), P: dev([0.25, -1.75, 0.9], [0, -0.25, 0], 1.05), ...o })
    : base({ cam: [0.45, 0.8, 8.6], look: [0.45, 0.1, 0], fit: 5.6,
        L: dev([-0.9, 0, 0], [0, 0.22, 0]), P: dev([2.05, -0.1, 0.6], [0, -0.32, 0]), ...o });

const desktopClose = (o: Partial<Shot> = {}): Shot =>
  base({ ...LAPTOP_CLOSE, L: L_CENTER, P: dev([3.8, -0.5, 0.4], [0, -0.6, 0], 0.9), ...o });

const mobileClose = (lay: Lay, o: Partial<Shot> = {}): Shot =>
  base({ cam: [0, 0, lay.portrait ? 4.6 : 3.1], look: [0, 0, 0], fit: 1.0,
    L: dev([4.4, 0.1, -4.2], [0, -0.6, 0], 0.8), P: dev([0, 0, 0]), ...o });

const WIZARD: ScreenKey[] = ["wizard-0", "wizard-1", "wizard-2", "wizard-3", "wizard-3", "wizard-sent", "protocolo"];
export const FLOW_STEPS = [
  { title: "Escolha o tipo", text: "Solicitação de serviço, problema urbano ou infraestrutura escolar — cada tipo tem responsáveis próprios." },
  { title: "Preencha", text: "Título e descrição do que acontece, desde quando e o que você espera." },
  { title: "Local e anexos", text: "Localização e fotos são opcionais. A localização fica visível só para você e a equipe responsável." },
  { title: "Revise", text: "Tudo aparece em uma tela de revisão antes do envio." },
  { title: "Envie", text: "Nada é gravado até você enviar (ou salvar como rascunho)." },
  { title: "Protocolo gerado", text: "O número de protocolo só existe depois que o registro é realmente gravado no banco." },
  { title: "Acompanhe", text: "Situação, respostas da equipe e complementos ficam no histórico do protocolo." },
];

export const STATUS_FLOW: { key: AppState["status"] & string; label: string; tone: string; text: string }[] = [
  { key: "draft", label: "Rascunho", tone: "neutral", text: "Salvo só para você. Pode ser enviado ou cancelado a qualquer momento." },
  { key: "submitted", label: "Enviada", tone: "info", text: "Registrada com número de protocolo. A equipe recebe para triagem." },
  { key: "triage", label: "Em triagem", tone: "info", text: "A equipe avalia, define o responsável e o encaminhamento." },
  { key: "in_progress", label: "Em andamento", tone: "accent", text: "O atendimento está sendo executado pela equipe responsável." },
  { key: "waiting_citizen", label: "Aguardando você", tone: "warning", text: "A equipe pediu um complemento — sempre com justificativa registrada. Você responde pelo próprio protocolo." },
  { key: "resolved", label: "Resolvida", tone: "success", text: "A equipe concluiu. Ainda pode ser reaberta se necessário." },
  { key: "closed", label: "Encerrada · não atendida · cancelada", tone: "neutral", text: "Estados finais. Não atendimento e cancelamento exigem justificativa registrada." },
];

export const INFO_MODULES = [
  { key: "avisos", label: "Avisos", icon: "megaphone", text: "Comunicados por categoria, com fonte e data. Aprovados por uma pessoa diferente de quem escreveu." },
  { key: "obras", label: "Obras", icon: "crane", text: "Etapas, documentos e andamento — o percentual só aparece com critério e origem informados." },
  { key: "transparencia", label: "Transparência", icon: "chart", text: "Documentos públicos aprovados e a origem dos dados de cada módulo." },
  { key: "educacao", label: "Educação", icon: "school", text: "Escolas, calendário, matrícula, transporte e alimentação escolar. Nenhum dado individual de estudantes." },
  { key: "saude", label: "Saúde", icon: "health", text: "Unidades, serviços e horários confirmados, com data de verificação. Sem dados clínicos." },
  { key: "transporte", label: "Transporte", icon: "bus", text: "Linhas, horários e avisos de transporte público, publicados só após validar a fonte." },
] as const;

// ── Capítulos ────────────────────────────────────────────────────────
export const CHAPTERS: Chapter[] = [
  {
    id: "introducao", num: "01", title: "The Introduction", menu: "Introdução", len: 2.4,
    shot: (t) => seq(t, [
      [0, base({ cam: [0, 0.4, 9.5], look: [0, 0.3, 0], L: HIDE_L, P: HIDE_P })],
      [1.0, base({ cam: [0, 0.4, 9.5], look: [0, 0.3, 0], L: dev([0, -0.6, -2.5], [0.35, -0.9, 0], 0.8, 0.05), P: HIDE_P })],
      [2.0, base({ cam: [0.3, 0.8, 8.6], look: [0, 0.2, 0], L: dev([0, -0.1, -0.6], [0.08, -0.45, 0], 0.95, 0.7) })],
      [2.4, base({})],
    ]),
  },
  {
    id: "o-que-e", num: "02", title: "What is Utopy?", menu: "O que é", len: 3.0,
    shot: (t) => seq(t, [
      [0, base({})],
      [1.3, base({ cam: [-4.6, 1.5, 6.6], look: [0, 0.3, 0], L: dev([0, 0, 0], [0, -0.12, 0]), lsc: 0 })],
      [2.5, base({ cam: [4.3, 1.1, 6.9], look: [0, 0.25, 0], L: dev([0, 0, 0], [0, 0.18, 0]), lsc: 560 })],
      [3.0, base({ cam: [3.2, 1.0, 7.6], look: [0.3, 0.15, 0], L: dev([-0.4, 0, 0], [0, 0.2, 0]), lsc: 560 })],
    ]),
  },
  {
    id: "experiencia", num: "03", title: "Your Digital Experience", menu: "Desktop e mobile", len: 3.8,
    shot: (t, lay, s) => {
      if (s.view === "desktop") return desktopClose();
      if (s.view === "mobile") return mobileClose(lay, { ps: "home" });
      if (s.view === "compare") return compare(lay);
      return seq(t, [
        [0, compare(lay)],
        [0.5, desktopClose({ L: dev([0, 0, 0], [0, -0.55, 0]), cam: [1.2, 1.1, 4.6] })],
        [1.1, desktopClose()],
        [1.4, desktopClose({ lsc: 380 })],
        [1.95, base({ cam: [0.4, 0.5, 6.4], look: [0.3, 0, 0], fit: 3,
          L: dev([3.4, 0.1, -3.6], [0, -0.55, 0], 0.85), P: dev([0.35, 0, 1.0], [0.1, -2.6, 0.08]) })],
        [2.6, mobileClose(lay)],
        [2.95, mobileClose(lay, { psc: 520 })],
        [3.8, compare(lay)],
      ]);
    },
  },
  {
    id: "servicos", num: "04", title: "Services and Requests", menu: "Serviços", len: 4.4,
    shot: (t, lay, s) => {
      const lx = lay.portrait ? 0 : -1.15;
      const step = s.wizardStep ?? Math.min(6, Math.floor(range(t, 0.55, 4.0) * 7));
      const screen: ScreenKey = t < 0.55 && s.wizardStep === null ? "servicos" : WIZARD[step];
      const push = range(t, 0.3, 4.2);
      return base({
        cam: lay.portrait ? [0, 1.1 - push * 0.2, 7.2 - push * 1.6] : [lerp(0.2, -0.5, push), lerp(0.8, 0.95, push), lerp(7.6, 5.3, push)],
        look: lay.portrait ? [0, 0.6, -0.4] : [lerp(-0.3, -0.85, push), lerp(0.2, 0.42, push), lerp(0, -0.6, push)],
        fit: lay.portrait ? 3.4 : 4.2,
        L: dev([lx, lay.portrait ? 0.4 : 0, 0], [0, lay.portrait ? 0 : lerp(0.3, 0.12, push), 0]),
        P: HIDE_P, ls: screen,
      });
    },
  },
  {
    id: "protocolos", num: "05", title: "Tracking and Protocols", menu: "Protocolos", len: 3.8,
    shot: (t, lay) => {
      const k = range(t, 0, 3.8);
      const px = lay.portrait ? 0 : 1.35;
      return base({
        cam: lay.portrait ? [0, -0.2, 5.8] : [lerp(0.2, 0.8, k), lerp(0.3, 0.15, k), lerp(6.0, 4.6, k)],
        look: lay.portrait ? [0, -0.35, 0] : [lerp(0.45, 1.0, k), 0, 0],
        fit: lay.portrait ? 1.2 : 3.6,
        L: dev([-6.2, -0.6, -6.5], [0, 0.65, 0], 0.7),
        P: dev([px, lay.portrait ? -0.35 : 0, 0], [lerp(0.06, -0.02, k), lerp(-0.42, 0.18, k), 0], 1.05),
        ls: "protocolo", ps: "protocolo", psc: lerp(0, 300, range(t, 0.6, 2.6)),
      });
    },
  },
  {
    id: "informacao", num: "06", title: "Public Information", menu: "Informação pública", len: 4.4,
    shot: (t, lay, s) => {
      const seg = 4.2 / INFO_MODULES.length;
      const i = Math.min(INFO_MODULES.length - 1, Math.floor(Math.max(0, t - 0.1) / seg));
      const local = (t - 0.1 - i * seg) / seg;
      // O giro do celular na troca de módulo é animado no tempo pelo Driver (não depende do scroll).
      const key = (s.module ?? INFO_MODULES[i].key) as ScreenKey;
      const px = lay.portrait ? 0 : 0.85;
      return base({
        cam: lay.portrait ? [0, -0.4, 5.6] : [0.35, 0.15, 4.7],
        look: lay.portrait ? [0, -0.45, 0] : [0.6, 0, 0],
        fit: lay.portrait ? 1.2 : 3.2,
        L: dev([-6.2, -0.6, -6.5], [0, 0.7, 0], 0.7),
        P: dev([px, lay.portrait ? -0.45 : 0, 0.3], [0.04, -0.2, 0], 1.05),
        ls: "home", ps: key, psc: s.module ? 0 : lerp(0, 120, range(local, 0.45, 1)),
      });
    },
  },
  {
    id: "participacao", num: "07", title: "Community Participation", menu: "Participação", len: 3.4,
    shot: (t, lay) => seq(t, [
      [0, compare(lay, { ls: "participacao", ps: "proposta" })],
      [1.4, lay.portrait
        ? mobileClose(lay, { ps: "proposta", cam: [0, -0.1, 4.4] })
        : base({ cam: [1.7, 0.1, 4.2], look: [1.85, -0.05, 0.6], fit: 1.4, L: dev([-3.0, 0, -2.8], [0, 0.45, 0], 0.85),
            P: dev([1.95, -0.1, 0.6], [0, -0.12, 0]), ls: "participacao", ps: "proposta" })],
      [2.6, lay.portrait
        ? mobileClose(lay, { ps: "proposta", cam: [0, -0.1, 4.4], psc: 180 })
        : base({ cam: [1.7, 0.1, 4.2], look: [1.85, -0.05, 0.6], fit: 1.4, L: dev([-3.0, 0, -2.8], [0, 0.45, 0], 0.85),
            P: dev([1.95, -0.1, 0.6], [0, -0.12, 0]), ls: "participacao", ps: "proposta", psc: 180 })],
      [3.4, compare(lay, { ls: "participacao", ps: "proposta", psc: 180 })],
    ]),
  },
  {
    id: "confianca", num: "08", title: "Transparency and Trust", menu: "Transparência", len: 3.2,
    shot: (t, lay) => {
      const k = range(t, 0, 3.2);
      return base({
        cam: lay.portrait ? [0, 1.1, 6.4] : [lerp(1.8, -1.4, k), lerp(1.1, 0.8, k), lerp(6.3, 5.6, k)],
        look: lay.portrait ? [0, 0.4, -0.5] : [lerp(0.4, -0.3, k), 0.35, -0.5],
        fit: 3.4,
        L: dev([lay.portrait ? 0 : 0.5, lay.portrait ? 0.3 : 0, 0], [0, lerp(-0.3, 0.22, k), 0]),
        ls: "home-status", lsc: lerp(1180, 1180, k),
      });
    },
  },
  {
    id: "resumo", num: "09", title: "Product Summary", menu: "Resumo", len: 3.0,
    shot: (t, lay) => {
      const a = range(t, 0.1, 2.8) * Math.PI * 2;
      const R = lay.portrait ? 12 : 9.2;
      return base({
        cam: [Math.sin(a) * R, 1.6 + Math.sin(a * 2) * 0.3, Math.cos(a) * R],
        look: [0.2, 0.1, 0.2], fit: lay.portrait ? 3.8 : 5.4,
        L: dev([-1.0, 0, 0], [0, 0.15, 0]), P: dev([1.45, -0.1, 0.55], [0, -0.3, 0]),
        ls: "home", ps: "cidadao",
      });
    },
  },
  {
    id: "final", num: "10", title: "The Final", menu: "Final", len: 1.8,
    shot: (_t, lay) => lay.portrait
      ? base({ cam: [0, -0.6, 11.5], look: [0, -0.9, 0], fit: 3.6,
          L: dev([0, -0.4, -0.4], [0.05, 0.15, 0], 0.9), P: dev([0.3, -2.4, 0.9], [0, -0.25, 0], 0.95), ps: "home" })
      : base({ cam: [0.2, 0.4, 9.6], look: [0.25, -0.15, 0], fit: 5.4,
          L: dev([-0.95, -0.45, 0], [0, 0.26, 0], 0.85), P: dev([1.6, -0.55, 0.6], [0, -0.32, 0], 0.85), ps: "home" }),
  },
];

/** Índices exibidos (para destacar etapa/situação/módulo nas camadas de texto). */
export const wizardIndexAt = (t: number, s: AppState) => s.wizardStep ?? Math.min(6, Math.floor(range(t, 0.55, 4.0) * 7));
export const statusIndexAt = (t: number, s: AppState) =>
  s.status ? STATUS_FLOW.findIndex((x) => x.key === s.status) : Math.min(6, Math.floor(range(t, 0.2, 3.4) * 7));
export const moduleIndexAt = (t: number, s: AppState) => {
  if (s.module) return INFO_MODULES.findIndex((m) => m.key === s.module);
  const seg = 4.2 / INFO_MODULES.length;
  return Math.min(INFO_MODULES.length - 1, Math.floor(Math.max(0, t - 0.1) / seg));
};

export const STARTS: number[] = CHAPTERS.reduce<number[]>((acc, c, i) => { acc.push(i === 0 ? 0 : acc[i - 1] + CHAPTERS[i - 1].len); return acc; }, []);
export const TOTAL = STARTS[STARTS.length - 1] + CHAPTERS[CHAPTERS.length - 1].len;

/** Capítulo e progresso local para uma posição de scroll u (em alturas de tela). */
export function locate(u: number): { i: number; t: number } {
  let i = 0;
  for (let k = 0; k < STARTS.length; k++) if (u >= STARTS[k] - 0.001) i = k;
  return { i, t: u - STARTS[i] };
}

const BLEND = 0.7;
/** Enquadramento final: o roteiro do capítulo, encadeado suavemente com o início do próximo. */
export function shotAt(u: number, lay: Lay, s: AppState, mix: (a: Shot, b: Shot, t: number) => Shot): Shot {
  const { i, t } = locate(u);
  const c = CHAPTERS[i];
  const cur = c.shot(Math.min(t, c.len), lay, s);
  if (i < CHAPTERS.length - 1 && t > c.len - BLEND) {
    const next = CHAPTERS[i + 1].shot(0, lay, { ...s, view: "auto", wizardStep: null, status: null, module: null });
    const k = (t - (c.len - BLEND)) / BLEND;
    return mix(cur, next, k * k * (3 - 2 * k));
  }
  return cur;
}
