import { useState } from 'react';
import { Card, SUITS, SUIT_INFO, Suit } from '../engine/types';
import { SUIT_ICON_SPRITES } from '../art/pixelSprites';
import { playClick, playTrickLose, playTrickWin } from '../audio/sfx';
import { PixelCard } from './PixelCard';
import { PixelDialog } from './PixelDialog';
import { PixelSprite } from './PixelSprite';

interface LearnModalProps {
  open: boolean;
  onClose: () => void;
  onStartGame: () => void;
}

type MainTab = 'rules' | 'practice';
type RuleTab = 'deck' | 'trump' | 'tricks' | 'scoring';

interface PracticeOption {
  id: string;
  label: string;
  isCorrect: boolean;
  explanation: string;
}

interface PracticeScenario {
  id: string;
  title: string;
  prompt: string;
  trumpSuit: Suit | null;
  cards: { label: string; card: Card }[];
  options: PracticeOption[];
}

const SCENARIOS: PracticeScenario[] = [
  {
    id: 'trump-beats-high',
    title: 'Trunfo contra carta alta',
    prompt: 'O trunfo é Verde (Elfos). O naipe puxado foi Azul (Humanos). Quem vence esta vaza?',
    trumpSuit: 'green',
    cards: [
      { label: 'Ana', card: { id: 'p1-b13', kind: 'suit', suit: 'blue', value: 13 } },
      { label: 'Beto', card: { id: 'p1-g2', kind: 'suit', suit: 'green', value: 2 } },
      { label: 'Cris', card: { id: 'p1-b10', kind: 'suit', suit: 'blue', value: 10 } },
    ],
    options: [
      {
        id: 'ana',
        label: 'Ana (Humanos 13)',
        isCorrect: false,
        explanation: 'Mesmo sendo o Rei de Humanos (13), qualquer carta do naipe de trunfo vence uma carta comum.',
      },
      {
        id: 'beto',
        label: 'Beto (Elfos 2)',
        isCorrect: true,
        explanation: 'Correto! Um Elfos 2 de trunfo derrota até o 13 de outro naipe.',
      },
      {
        id: 'cris',
        label: 'Cris (Humanos 10)',
        isCorrect: false,
        explanation: 'O naipe de trunfo (Elfos) sempre supera o naipe puxado (Humanos).',
      },
    ],
  },
  {
    id: 'two-wizards',
    title: 'Dois Magos na mesma vaza',
    prompt: 'Dois jogadores lançaram Magos na mesma vaza. Quem leva?',
    trumpSuit: 'red',
    cards: [
      { label: 'Lia', card: { id: 'p2-r13', kind: 'suit', suit: 'red', value: 13 } },
      { label: 'Pedro', card: { id: 'p2-w0', kind: 'wizard', variant: 0 } },
      { label: 'Sofia', card: { id: 'p2-w1', kind: 'wizard', variant: 1 } },
    ],
    options: [
      {
        id: 'lia',
        label: 'Lia (Gigantes 13 de trunfo)',
        isCorrect: false,
        explanation: 'Magos vencem qualquer carta comum, mesmo sendo o 13 de trunfo.',
      },
      {
        id: 'pedro',
        label: 'Pedro (primeiro Mago)',
        isCorrect: true,
        explanation: 'Exato! Quando saem dois ou mais Magos, vence sempre o PRIMEIRO Mago jogado.',
      },
      {
        id: 'sofia',
        label: 'Sofia (último Mago)',
        isCorrect: false,
        explanation: 'O último Mago perde para o primeiro. Ordem de jogada decide o empate entre Magos!',
      },
    ],
  },
  {
    id: 'follow-suit',
    title: 'Obrigação de seguir o naipe',
    prompt: 'Humanos (Azul) foi puxado. Você tem Humanos 3, Gigantes 13 e um Mago. Qual carta NÃO pode ser jogada?',
    trumpSuit: 'yellow',
    cards: [
      { label: 'Na mesa', card: { id: 'p3-b9', kind: 'suit', suit: 'blue', value: 9 } },
      { label: 'Sua mão', card: { id: 'p3-b3', kind: 'suit', suit: 'blue', value: 3 } },
      { label: 'Sua mão', card: { id: 'p3-r13', kind: 'suit', suit: 'red', value: 13 } },
      { label: 'Sua mão', card: { id: 'p3-w2', kind: 'wizard', variant: 2 } },
    ],
    options: [
      {
        id: 'b3',
        label: 'Humanos 3',
        isCorrect: false,
        explanation: 'Humanos 3 segue o naipe puxado, então é totalmente permitido.',
      },
      {
        id: 'r13',
        label: 'Gigantes 13',
        isCorrect: true,
        explanation: 'Isso mesmo! Como você tem uma carta de Humanos na mão, é obrigado a seguir o naipe ou jogar Mago/Bobo.',
      },
      {
        id: 'w2',
        label: 'Mago da Mata',
        isCorrect: false,
        explanation: 'Magos e Bobos podem ser jogados a qualquer momento, mesmo quando você tem o naipe puxado.',
      },
    ],
  },
  {
    id: 'jester-lead',
    title: 'Bobo abrindo a vaza',
    prompt: 'Leo abriu com um Bobo. Depois saíram Amarelo 4, Vermelho 13 e Amarelo 9. Sem trunfo. Quem vence?',
    trumpSuit: null,
    cards: [
      { label: 'Leo', card: { id: 'p4-j0', kind: 'jester', variant: 0 } },
      { label: 'Bia', card: { id: 'p4-y4', kind: 'suit', suit: 'yellow', value: 4 } },
      { label: 'Guto', card: { id: 'p4-r13', kind: 'suit', suit: 'red', value: 13 } },
      { label: 'Nina', card: { id: 'p4-y9', kind: 'suit', suit: 'yellow', value: 9 } },
    ],
    options: [
      {
        id: 'leo',
        label: 'Leo (Bobo)',
        isCorrect: false,
        explanation: 'Um Bobo só vence quando TODOS os jogadores jogam Bobo na mesma vaza.',
      },
      {
        id: 'guto',
        label: 'Guto (Anões? Não, Gigantes 13)',
        isCorrect: false,
        explanation: 'Como o Bobo não tem naipe, a primeira carta comum (Anões 4) definiu Amarelo como naipe da vaza.',
      },
      {
        id: 'nina',
        label: 'Nina (Anões 9)',
        isCorrect: true,
        explanation: 'Perfeito! O Bobo cede a definição do naipe para Bia (Amarelo). Sem trunfo, Nina leva com Amarelo 9.',
      },
    ],
  },
  {
    id: 'scoring-calc',
    title: 'Cálculo de pontos',
    prompt: 'Você apostou 2 vazas e terminou a rodada com exatamente 2 vazas. Quantos pontos ganha?',
    trumpSuit: null,
    cards: [],
    options: [
      {
        id: '20',
        label: '+20 pontos',
        isCorrect: false,
        explanation: '20 é o bônus fixo por acertar a aposta. Você ainda soma +10 por cada vaza ganha.',
      },
      {
        id: '40',
        label: '+40 pontos',
        isCorrect: true,
        explanation: 'Acertou! Aposta exata rende +20 + (10 × 2) = +40 pontos.',
      },
      {
        id: '30',
        label: '+30 pontos',
        isCorrect: false,
        explanation: 'A fórmula é 20 + 10 por vaza ganha. Com 2 vazas: 20 + 20 = 40 pontos.',
      },
    ],
  },
];

export function LearnModal({ open, onClose, onStartGame }: LearnModalProps) {
  const [mainTab, setMainTab] = useState<MainTab>('rules');
  const [ruleTab, setRuleTab] = useState<RuleTab>('deck');
  const [scenarioIdx, setScenarioIdx] = useState(0);
  const [selectedOptId, setSelectedOptId] = useState<string | null>(null);
  const [solvedIds, setSolvedIds] = useState<string[]>([]);

  const scenario = SCENARIOS[scenarioIdx];
  const selectedOpt = scenario.options.find((o) => o.id === selectedOptId) ?? null;

  const handleSelectOption = (opt: PracticeOption) => {
    setSelectedOptId(opt.id);
    if (opt.isCorrect) {
      playTrickWin();
      if (!solvedIds.includes(scenario.id)) {
        setSolvedIds((prev) => [...prev, scenario.id]);
      }
    } else {
      playTrickLose();
    }
  };

  const handleNextScenario = () => {
    playClick();
    setSelectedOptId(null);
    setScenarioIdx((prev) => (prev + 1) % SCENARIOS.length);
  };

  const handlePrevScenario = () => {
    playClick();
    setSelectedOptId(null);
    setScenarioIdx((prev) => (prev - 1 + SCENARIOS.length) % SCENARIOS.length);
  };

  return (
    <PixelDialog
      open={open}
      onClose={onClose}
      title="Manual do Mago"
      titleId="learn-modal-title"
      wide
      closedBy="any"
      footer={
        <>
          <button type="button" className="px-btn" onClick={onClose}>
            Fechar
          </button>
          <button
            type="button"
            className="px-btn px-btn--primary"
            onClick={() => {
              playClick();
              onStartGame();
            }}
          >
            Começar Partida
          </button>
        </>
      }
    >
      <div className="learn-tabs" role="tablist" aria-label="Modo de aprendizado">
        <button
          type="button"
          role="tab"
          aria-selected={mainTab === 'rules'}
          className={`tab-btn ${mainTab === 'rules' ? 'is-active' : ''}`}
          onClick={() => {
            playClick();
            setMainTab('rules');
          }}
        >
          Livro de Regras
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mainTab === 'practice'}
          className={`tab-btn ${mainTab === 'practice' ? 'is-active' : ''}`}
          onClick={() => {
            playClick();
            setMainTab('practice');
          }}
        >
          Praticar ({solvedIds.length}/{SCENARIOS.length})
        </button>
      </div>

      {mainTab === 'rules' ? (
        <>
          <div className="learn-subtabs" role="tablist" aria-label="Tópicos das regras">
            {(
              [
                ['deck', 'Baralho'],
                ['trump', 'Trunfo'],
                ['tricks', 'Vazas'],
                ['scoring', 'Pontos'],
              ] as [RuleTab, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={ruleTab === id}
                className={`tab-btn ${ruleTab === id ? 'is-active' : ''}`}
                onClick={() => {
                  playClick();
                  setRuleTab(id);
                }}
              >
                {label}
              </button>
            ))}
          </div>

          {ruleTab === 'deck' && (
            <div className="rule-section">
              <div className="rule-block">
                <h3>60 cartas no total</h3>
                <p>
                  São 4 naipes numerados de 1 a 13 (52 cartas), além de 4 Magos e 4 Bobos da Corte.
                </p>
                <div className="rule-cards-row">
                  {SUITS.map((suit) => (
                    <div key={suit} className="rule-card-item">
                      <PixelCard card={{ id: `ex-${suit}`, kind: 'suit', suit, value: 13 }} size="sm" />
                      <span>{SUIT_INFO[suit].name}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rule-block">
                <h3>Cartas especiais</h3>
                <div className="rule-cards-row">
                  <div className="rule-card-item">
                    <PixelCard card={{ id: 'ex-w', kind: 'wizard', variant: 0 }} size="sm" />
                    <strong>4 Magos</strong>
                    <span>Vencem sempre</span>
                  </div>
                  <div className="rule-card-item">
                    <PixelCard card={{ id: 'ex-j', kind: 'jester', variant: 0 }} size="sm" />
                    <strong>4 Bobos</strong>
                    <span>Perdem sempre</span>
                  </div>
                </div>
              </div>

              <div className="rule-block">
                <h3>Rodadas crescentes</h3>
                <p>
                  Na rodada 1 cada jogador recebe 1 carta; na rodada 2 recebe 2; e assim por diante até distribuir todo o baralho (20 rodadas em 3 jogadores, 15 em 4, 12 em 5 e 10 em 6).
                </p>
              </div>
            </div>
          )}

          {ruleTab === 'trump' && (
            <div className="rule-section">
              <div className="rule-block">
                <h3>Definindo o naipe de trunfo</h3>
                <p>Após distribuir as cartas, vira-se a carta do topo do monte restante:</p>
                <div className="rule-cards-row">
                  <div className="rule-card-item">
                    <PixelCard card={{ id: 'tr-s', kind: 'suit', suit: 'green', value: 7 }} size="sm" isTrump />
                    <strong>Carta comum</strong>
                    <span>Define o trunfo</span>
                  </div>
                  <div className="rule-card-item">
                    <PixelCard card={{ id: 'tr-j', kind: 'jester', variant: 1 }} size="sm" />
                    <strong>Bobo</strong>
                    <span>Sem trunfo</span>
                  </div>
                  <div className="rule-card-item">
                    <PixelCard card={{ id: 'tr-w', kind: 'wizard', variant: 3 }} size="sm" />
                    <strong>Mago</strong>
                    <span>Carteador escolhe</span>
                  </div>
                </div>
                <p>
                  Na última rodada não sobram cartas no monte, então a rodada é sempre disputada sem trunfo.
                </p>
              </div>

              <div className="rule-block">
                <h3>Apostas antes de jogar</h3>
                <p>
                  Em sentido horário, começando à esquerda do carteador, cada jogador declara quantas vazas acha que vai ganhar na rodada.
                </p>
                <p>
                  Na opção <strong>Regra de torneio</strong>, a soma de todas as apostas não pode ser igual ao número de vazas da rodada.
                </p>
              </div>
            </div>
          )}

          {ruleTab === 'tricks' && (
            <div className="rule-section">
              <div className="rule-block">
                <h3>Seguir o naipe</h3>
                <p>
                  Você é obrigado a jogar uma carta do mesmo naipe da primeira carta comum jogada na vaza, se tiver. Se não tiver, pode jogar qualquer carta.
                </p>
                <p>
                  <strong>Exceção:</strong> Magos e Bobos podem ser jogados a qualquer momento, mesmo que você tenha o naipe puxado.
                </p>
              </div>

              <div className="rule-block">
                <h3>Ordem de vitória na vaza</h3>
                <ol style={{ paddingLeft: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                  <li>Se sair um ou mais <strong>Magos</strong>, vence o <strong>primeiro Mago</strong> jogado.</li>
                  <li>Se <strong>todos</strong> jogarem Bobo, vence o <strong>primeiro Bobo</strong> jogado.</li>
                  <li>Se houver cartas do <strong>naipe de trunfo</strong>, vence o trunfo de maior número.</li>
                  <li>Caso contrário, vence a maior carta do <strong>naipe puxado</strong>.</li>
                </ol>
                <p>
                  Se a vaza começar com um ou mais Bobos, a primeira carta comum define o naipe a seguir. Se começar com Mago, ninguém é obrigado a seguir naipe.
                </p>
              </div>
            </div>
          )}

          {ruleTab === 'scoring' && (
            <div className="rule-section">
              <div className="rule-block">
                <h3>Pontuação ao fim de cada rodada</h3>
                <p>
                  <strong>Aposta exata:</strong> +20 pontos + 10 pontos por vaza ganha.
                </p>
                <ul style={{ paddingLeft: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                  <li>Apostou 0 e ganhou 0: <strong>+20 pontos</strong></li>
                  <li>Apostou 1 e ganhou 1: <strong>+30 pontos</strong></li>
                  <li>Apostou 3 e ganhou 3: <strong>+50 pontos</strong></li>
                </ul>
              </div>

              <div className="rule-block">
                <h3>Quando você erra a aposta</h3>
                <p>
                  <strong>Diferença:</strong> -10 pontos para cada vaza a mais ou a menos.
                </p>
                <ul style={{ paddingLeft: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                  <li>Apostou 2 e ganhou 1: <strong>-10 pontos</strong></li>
                  <li>Apostou 0 e ganhou 2: <strong>-20 pontos</strong></li>
                  <li>Apostou 4 e ganhou 1: <strong>-30 pontos</strong></li>
                </ul>
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="practice-mat">
          <div className="practice-progress">
            <span>Desafio {scenarioIdx + 1} de {SCENARIOS.length}</span>
            <span>
              {scenario.trumpSuit ? (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                  <span style={{ width: 14, height: 14, display: 'inline-block' }}>
                    <PixelSprite sprite={SUIT_ICON_SPRITES[scenario.trumpSuit]} />
                  </span>
                  Trunfo: {SUIT_INFO[scenario.trumpSuit].name}
                </span>
              ) : (
                'Sem trunfo'
              )}
            </span>
          </div>

          <h3 style={{ fontFamily: 'var(--font-body)', fontSize: '1.1rem', color: 'var(--text-primary)' }}>
            {scenario.title}
          </h3>
          <p>{scenario.prompt}</p>

          {scenario.cards.length > 0 && (
            <div className="rule-cards-row">
              {scenario.cards.map((item, idx) => (
                <div key={idx} className="rule-card-item" style={{ color: 'var(--text-primary)' }}>
                  <PixelCard
                    card={item.card}
                    size="sm"
                    isTrump={
                      scenario.trumpSuit !== null &&
                      item.card.kind === 'suit' &&
                      item.card.suit === scenario.trumpSuit
                    }
                  />
                  <span>{item.label}</span>
                </div>
              ))}
            </div>
          )}

          <div className="practice-options">
            {scenario.options.map((opt) => {
              const isSelected = selectedOptId === opt.id;
              let btnClass = 'px-btn px-btn--full';
              if (isSelected) {
                btnClass += opt.isCorrect ? ' px-btn--success' : ' px-btn--danger';
              }
              return (
                <button
                  key={opt.id}
                  type="button"
                  className={btnClass}
                  onClick={() => handleSelectOption(opt)}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {selectedOpt && (
            <div className={`practice-feedback ${selectedOpt.isCorrect ? 'is-ok' : 'is-err'}`}>
              <strong>{selectedOpt.isCorrect ? 'Acertou!' : 'Tente de novo:'}</strong> {selectedOpt.explanation}
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
            <button type="button" className="px-btn px-btn--sm" onClick={handlePrevScenario}>
              Anterior
            </button>
            <button type="button" className="px-btn px-btn--secondary px-btn--sm" onClick={handleNextScenario}>
              Próximo desafio
            </button>
          </div>
        </div>
      )}
    </PixelDialog>
  );
}
