import type { IconName } from "@/components/ui/icon";
import type { Permission } from "@/domain/permissions";

export const PUBLIC_NAV = [
  { href: "/servicos", label: "Serviços" },
  { href: "/avisos", label: "Avisos" },
  { href: "/obras", label: "Obras" },
  { href: "/educacao", label: "Educação" },
  { href: "/transparencia", label: "Transparência" },
  { href: "/enquetes", label: "Enquetes" },
  { href: "/participacao", label: "Participação" },
  { href: "/mapa", label: "Mapa" },
  { href: "/como-funciona", label: "Como funciona" },
] as const;

export const PUBLIC_FOOTER = {
  informacao: [
    { href: "/avisos", label: "Avisos" },
    { href: "/obras", label: "Obras" },
    { href: "/transparencia", label: "Transparência" },
    { href: "/educacao", label: "Educação" },
    { href: "/saude", label: "Saúde" },
    { href: "/transporte", label: "Transporte" },
    { href: "/mapa", label: "Mapa" },
    { href: "/acontecendo", label: "O que está acontecendo" },
  ],
  participar: [
    { href: "/enquetes", label: "Enquetes da Cidade" },
    { href: "/servicos", label: "Serviços" },
    { href: "/participacao", label: "Propostas da comunidade" },
    { href: "/como-funciona", label: "Como funciona" },
    { href: "/perguntas-frequentes", label: "Perguntas frequentes" },
    { href: "/entrar", label: "Entrar" },
  ],
  institucional: [
    { href: "/privacidade", label: "Privacidade" },
    { href: "/termos", label: "Termos de uso" },
    { href: "/acessibilidade", label: "Acessibilidade" },
    { href: "/contato", label: "Contato" },
  ],
};

export type PortalNavItem = { href: string; label: string; icon: IconName; permission?: Permission; group?: string; exact?: boolean };

export const CITIZEN_NAV: PortalNavItem[] = [
  { href: "/cidadao", label: "Visão geral", icon: "home", exact: true },
  { href: "/cidadao/protocolos", label: "Protocolos", icon: "inbox" },
  { href: "/cidadao/problemas", label: "Relatar problema", icon: "pin" },
  { href: "/cidadao/agendamentos", label: "Agendamentos", icon: "calendar" },
  { href: "/cidadao/acesso-informacao", label: "Acesso à informação", icon: "scale" },
  { href: "/cidadao/participacao", label: "Participação", icon: "bulb", group: "Comunidade" },
  { href: "/cidadao/enquetes", label: "Enquetes", icon: "poll", group: "Comunidade" },
  { href: "/cidadao/historico", label: "Minha participação", icon: "history", group: "Comunidade" },
  { href: "/cidadao/educacao", label: "Educação", icon: "school", group: "Informação" },
  { href: "/cidadao/saude", label: "Saúde", icon: "health", group: "Informação" },
  { href: "/cidadao/transporte", label: "Transporte", icon: "bus", group: "Informação" },
  { href: "/cidadao/mapa", label: "Mapa", icon: "map", group: "Informação" },
  { href: "/cidadao/avisos", label: "Avisos", icon: "bell", group: "Conta" },
  { href: "/cidadao/perfil", label: "Perfil e privacidade", icon: "user", group: "Conta" },
];

export const CITIZEN_BOTTOM_NAV = [
  { href: "/cidadao", label: "Início", icon: "home" as IconName, exact: true },
  { href: "/cidadao/protocolos", label: "Protocolos", icon: "inbox" as IconName },
  { href: "/cidadao/protocolos/novo", label: "Abrir", icon: "plus" as IconName, primary: true },
  { href: "/cidadao/avisos", label: "Avisos", icon: "bell" as IconName },
  { href: "/cidadao/perfil", label: "Perfil", icon: "user" as IconName },
];

export const STAFF_NAV: PortalNavItem[] = [
  { href: "/gestao", label: "Painel", icon: "home", exact: true },
  { href: "/gestao/atendimento", label: "Fila de atendimento", icon: "inbox", permission: "requests.read", group: "Atendimento" },
  { href: "/gestao/protocolos", label: "Protocolos", icon: "list", permission: "requests.read", group: "Atendimento" },
  { href: "/gestao/ouvidoria", label: "Ouvidoria", icon: "shield", permission: "ombudsman.read", group: "Atendimento" },
  { href: "/gestao/acesso-informacao", label: "LAI / e-SIC", icon: "scale", permission: "information_requests.read", group: "Atendimento" },
  { href: "/gestao/agendamentos", label: "Agendamentos", icon: "calendar", permission: "appointments.manage", group: "Atendimento" },
  { href: "/gestao/obras", label: "Obras", icon: "crane", permission: "works.manage", group: "Conteúdo" },
  { href: "/gestao/comunicacao", label: "Comunicação", icon: "megaphone", permission: "notices.draft", group: "Conteúdo" },
  { href: "/gestao/educacao", label: "Educação", icon: "school", permission: "education.manage", group: "Conteúdo" },
  { href: "/gestao/documentos", label: "Documentos", icon: "folder", permission: "documents.manage", group: "Conteúdo" },
  { href: "/gestao/participacao", label: "Moderação", icon: "flag", permission: "participation.moderate", group: "Conteúdo" },
  { href: "/gestao/enquetes", label: "Enquetes", icon: "poll", permission: "polls.manage", group: "Conteúdo" },
  { href: "/gestao/informacoes-locais", label: "Informação local e mapa", icon: "map", permission: "notices.approve", group: "Conteúdo" },
  { href: "/gestao/equipes", label: "Equipes", icon: "users", permission: "staff.manage", group: "Governança" },
  { href: "/gestao/permissoes", label: "Permissões", icon: "key", permission: "permissions.manage", group: "Governança" },
  { href: "/gestao/auditoria", label: "Auditoria", icon: "history", permission: "audit.read", group: "Governança" },
  { href: "/gestao/relatorios", label: "Relatórios", icon: "chart", permission: "reports.read", group: "Governança" },
  { href: "/gestao/configuracoes", label: "Configurações", icon: "settings", permission: "settings.manage", group: "Governança" },
];
