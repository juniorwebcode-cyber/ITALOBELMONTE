import { FormEvent, useEffect, useRef, useState } from 'react';
import { ArrowUpRight, MessageCircle, Send, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ASSISTANT_AVATAR_PATH,
  INSTAGRAM_URL,
  THREADS_URL,
} from '../data/showcaseDefaults';
import { Work } from '../types';
import { ResilientImage } from './ResilientImage';

interface AssistantAction {
  label: string;
  href: string;
  external?: boolean;
  emphasis?: 'primary' | 'secondary';
}

interface ChatMessage {
  id: string;
  sender: 'assistant' | 'user';
  text: string;
  actions?: AssistantAction[];
}

interface VirtualAssistantWidgetProps {
  works: Work[];
}

const QUICK_PROMPTS = [
  'Qual é a última obra?',
  'Instagram e Threads',
  'Sobre Italo Belmonte',
  'Como falar com o autor?',
];

const SOCIAL_ACTIONS: AssistantAction[] = [
  {
    label: 'Ir para o Instagram',
    href: INSTAGRAM_URL,
    external: true,
    emphasis: 'primary',
  },
  {
    label: 'Ir para o Threads',
    href: THREADS_URL,
    external: true,
    emphasis: 'secondary',
  },
];

function buildAssistantReply(rawInput: string, works: Work[]): Omit<ChatMessage, 'id' | 'sender'> {
  const q = rawInput
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();

  const featured = works.find((w) => w.featured) || works[0];
  const featuredTitle = featured?.title || 'A Casa dos Espelhos Frios';
  const featuredYear = featured?.releaseYear || '2026';

  if (
    q.includes('instagram') ||
    q.includes('threads') ||
    q.includes('rede') ||
    q.includes('perfil') ||
    q.includes('seguir') ||
    q.includes('social')
  ) {
    return {
      text: 'O Italo Belmonte compartilha bastidores, trechos inéditos e conversa diretamente com leitores no Instagram e no Threads. Escolha abaixo por onde prefere acompanhar:',
      actions: SOCIAL_ACTIONS,
    };
  }

  if (
    q.includes('obra') ||
    q.includes('livro') ||
    q.includes('lancamento') ||
    q.includes('ler') ||
    q.includes('comprar') ||
    q.includes('catalogo') ||
    q.includes('sinopse')
  ) {
    return {
      text: `O destaque atual é "${featuredTitle}" (${featuredYear}). Você pode explorar as sinopses e trechos completos na seção de Obras e acompanhar novidades de edições e bastidores direto no Instagram e no Threads.`,
      actions: [
        { label: 'Ver obras no site', href: '#obras', emphasis: 'secondary' },
        ...SOCIAL_ACTIONS,
      ],
    };
  }

  if (
    q.includes('autor') ||
    q.includes('italo') ||
    q.includes('quem') ||
    q.includes('sobre') ||
    q.includes('estilo') ||
    q.includes('genero')
  ) {
    return {
      text: 'Italo Belmonte escreve terror psicológico e drama sombrio com foco em tensão atmosférica, memória e conflitos humanos. Para acompanhar sua rotina de escrita e interagir de perto, acesse as redes oficiais:',
      actions: [
        { label: 'Ler biografia', href: '#sobre', emphasis: 'secondary' },
        ...SOCIAL_ACTIONS,
      ],
    };
  }

  if (
    q.includes('falar') ||
    q.includes('contato') ||
    q.includes('mensagem') ||
    q.includes('dm') ||
    q.includes('evento') ||
    q.includes('parceria') ||
    q.includes('imprensa')
  ) {
    return {
      text: 'O canal mais rápido para falar com o Italo Belmonte sobre parcerias, eventos ou impressões de leitura é enviando uma mensagem pelo Instagram ou acompanhando suas conversas diárias no Threads.',
      actions: SOCIAL_ACTIONS,
    };
  }

  if (
    q.includes('newsletter') ||
    q.includes('email') ||
    q.includes('novidade') ||
    q.includes('diario') ||
    q.includes('blog') ||
    q.includes('texto')
  ) {
    return {
      text: 'Você pode cadastrar seu e-mail na Newsletter para receber contos e avisos de lançamento, ler os ensaios do Diário e acompanhar tudo em tempo real no Instagram e Threads.',
      actions: [
        { label: 'Ir para Newsletter', href: '#newsletter', emphasis: 'secondary' },
        ...SOCIAL_ACTIONS,
      ],
    };
  }

  if (
    q.includes('oi') ||
    q.includes('ola') ||
    q.includes('bom dia') ||
    q.includes('boa tarde') ||
    q.includes('boa noite') ||
    q.includes('tudo bem') ||
    q.includes('obrigad')
  ) {
    return {
      text: 'Olá! Fico feliz em receber você por aqui. Posso ajudar com dúvidas sobre os livros ou levar você direto ao Instagram e ao Threads do Italo Belmonte.',
      actions: SOCIAL_ACTIONS,
    };
  }

  return {
    text: `Posso ajudar com informações sobre "${featuredTitle}", biografia e novidades do site. Para conversar direto com o Italo Belmonte ou acompanhar seus bastidores, visite o Instagram e o Threads oficiais:`,
    actions: SOCIAL_ACTIONS,
  };
}

export function VirtualAssistantWidget({ works }: VirtualAssistantWidgetProps) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'helena-welcome',
      sender: 'assistant',
      text: 'Olá, eu sou a Helena Moura, assistente editorial do Italo Belmonte. Como posso ajudar hoje?',
      actions: SOCIAL_ACTIONS,
    },
  ]);

  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [open, messages]);

  const sendQuestion = (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: trimmed,
    };

    const replyData = buildAssistantReply(trimmed, works);
    const assistantMsg: ChatMessage = {
      id: `assistant-${Date.now() + 1}`,
      sender: 'assistant',
      ...replyData,
    };

    setMessages((prev) => [...prev, userMsg, assistantMsg]);
    setInput('');
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    sendQuestion(input);
  };

  return (
    <div className="fixed bottom-5 left-4 sm:bottom-6 sm:left-6 z-40">
      <AnimatePresence mode="wait">
        {!open ? (
          <motion.button
            key="assistant-trigger"
            type="button"
            initial={{ opacity: 0, y: 12, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.94 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            onClick={() => setOpen(true)}
            aria-label="Abrir atendimento com Helena Moura, assistente de Italo Belmonte"
            className="btn-obsidian group flex items-center gap-3 pl-1.5 pr-3.5 sm:pr-4 py-1.5 border-[#2A2C38] hover:border-[#9E1B24]/80 backdrop-blur-md shadow-[0_18px_44px_-12px_rgba(0,0,0,0.92)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E1B24]"
          >
            <div className="w-10 h-10 rounded-full overflow-hidden border border-[#9E1B24]/60 shrink-0 bg-[#0B0C10]">
              <ResilientImage
                src={ASSISTANT_AVATAR_PATH}
                alt="Helena Moura"
                fallbackTitle="Helena Moura"
                className="w-full h-full object-cover object-top"
              />
            </div>

            <div className="text-left pr-0.5">
              <span className="block text-xs sm:text-[13px] font-medium text-[#F2EFE9] leading-tight whitespace-nowrap">
                Helena Moura
              </span>
              <span className="hidden sm:block text-[10px] text-[#9C9A94] leading-tight whitespace-nowrap">
                Assistente do Autor
              </span>
            </div>

            <MessageCircle className="w-4 h-4 text-[#D4404A] group-hover:text-[#F2EFE9] transition-colors shrink-0" />
          </motion.button>
        ) : (
          <motion.section
            key="assistant-panel"
            aria-label="Atendimento com Helena Moura"
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.96 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="w-[calc(100vw-2rem)] sm:w-[376px] max-h-[min(530px,calc(100vh-5.5rem))] flex flex-col rounded-3xl border border-[#242632] bg-[#0A0B0F]/95 backdrop-blur-xl shadow-[0_32px_90px_-18px_rgba(0,0,0,0.96)] overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3 px-4 py-3.5 border-b border-[#191B23] bg-[#0D0E14]/90">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-full overflow-hidden border border-[#9E1B24]/65 shrink-0 bg-[#050507]">
                  <ResilientImage
                    src={ASSISTANT_AVATAR_PATH}
                    alt="Helena Moura"
                    fallbackTitle="Helena Moura"
                    className="w-full h-full object-cover object-top"
                  />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display text-xl font-semibold text-[#F2EFE9] leading-tight truncate">
                    Helena Moura
                  </h2>
                  <p className="text-[11px] text-[#9C9A94] truncate">
                    Assistente Editorial · Italo Belmonte
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Fechar assistente"
                className="btn-obsidian w-9 h-9 flex items-center justify-center text-[#9C9A94] hover:text-[#F2EFE9] shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E1B24]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Conversation body */}
            <div
              ref={scrollRef}
              className="flex-1 overflow-y-auto px-4 py-4 space-y-3.5"
            >
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    msg.sender === 'user' ? 'items-end' : 'items-start'
                  }`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed ${
                      msg.sender === 'user'
                        ? 'bg-[#9E1B24] text-[#F2EFE9] rounded-br-sm'
                        : 'bg-[#12131A] border border-[#20222D] text-[#E3E0D9] rounded-bl-sm'
                    }`}
                  >
                    {msg.text}
                  </div>

                  {msg.actions && msg.actions.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5 max-w-[92%]">
                      {msg.actions.map((action) =>
                        action.external ? (
                          <a
                            key={`${msg.id}-${action.label}`}
                            href={action.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium whitespace-nowrap ${
                              action.emphasis === 'primary'
                                ? 'btn-crimson text-[#F2EFE9]'
                                : 'btn-obsidian text-[#E3E0D9] hover:text-[#F2EFE9]'
                            }`}
                          >
                            <span>{action.label}</span>
                            <ArrowUpRight className="w-3 h-3" />
                          </a>
                        ) : (
                          <a
                            key={`${msg.id}-${action.label}`}
                            href={action.href}
                            onClick={() => setOpen(false)}
                            className="btn-obsidian inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium text-[#D6D3CD] hover:text-[#F2EFE9] whitespace-nowrap"
                          >
                            <span>{action.label}</span>
                          </a>
                        )
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Quick suggestions */}
            <div className="px-4 py-2 border-t border-[#161820] bg-[#0B0C10]/70 flex items-center gap-1.5 overflow-x-auto">
              {QUICK_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => sendQuestion(prompt)}
                  className="btn-obsidian px-3 py-1.5 text-[11px] text-[#C8C4BC] hover:text-[#F2EFE9] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {prompt}
                </button>
              ))}
            </div>

            {/* Input bar */}
            <form
              onSubmit={handleSubmit}
              className="p-3 border-t border-[#191B23] bg-[#0D0E14] flex items-center gap-2"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Pergunte algo simples..."
                aria-label="Escreva sua pergunta para Helena Moura"
                className="flex-1 h-10 px-4 rounded-full bg-[#050507] border border-[#242632] focus:border-[#9E1B24] focus:outline-none text-xs text-[#F2EFE9] placeholder:text-[#6D6B66]"
              />
              <button
                type="submit"
                aria-label="Enviar pergunta"
                className="btn-crimson w-10 h-10 flex items-center justify-center text-[#F2EFE9] shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2EFE9]"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}
