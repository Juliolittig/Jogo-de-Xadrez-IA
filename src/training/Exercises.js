import { Chess } from 'chess.js';
import { promotionKeys, safePromotion } from './PromotionStudy.js';

const basics = [
  { title: 'A última casa', fen: '7k/5Q2/6K1/8/8/8/8/8 w - - 0 1', goal: 'mate',
    lesson: 'O rei e a dama trabalham juntos para retirar as casas de fuga.' },
  { title: 'Mate na última linha', fen: '6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1', goal: 'mate',
    lesson: 'Os próprios peões do rei podem impedir sua fuga pela frente.' },
  { title: 'Torre ativa', fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', goal: 'mate',
    lesson: 'Observe a coluna livre que leva a torre até a oitava linha.' },
  { title: 'Ataque das negras', fen: '8/8/8/8/8/5k2/5q2/7K b - - 0 1', goal: 'mate',
    lesson: 'Mesmo com poucas peças, o rei aliado ajuda a fechar a rede de mate.' },
  { title: 'Dama desprotegida', fen: '4k3/8/8/3q4/4P3/8/8/4K3 w - - 0 1', goal: 'capture', target: 'd5',
    lesson: 'Um peão pode capturar uma dama em sua diagonal.' },
  { title: 'O salto do cavalo', fen: '4k3/8/2r5/8/3N4/8/8/4K3 w - - 0 1', goal: 'capture', target: 'c6',
    lesson: 'O cavalo salta em L e pode capturar peças sem depender do caminho.' },
  { title: 'Dama das negras', fen: '4k3/8/8/4p3/3Q4/8/8/4K3 b - - 0 1', goal: 'capture', target: 'd4',
    lesson: 'Confira as diagonais dos peões antes de avaliar uma troca.' },
  { title: 'Bispo na diagonal', fen: '4k3/1r6/8/8/4B3/8/8/4K3 w - - 0 1', goal: 'capture', target: 'b7',
    lesson: 'O bispo percorre a diagonal enquanto as casas estiverem livres.' }
];

const additions = [
  { title: 'Rede de mate', fen: '7k/8/5K2/4Q3/8/8/8/8 w - - 0 1', goal: 'mate2', category: 'calculo', level: 'Intermediário',
    lesson: 'A dama restringe o rei. Calcule a resposta adversária antes de escolher a primeira jogada.' },
  { title: 'Mate no canto', fen: 'k7/8/2K5/3Q4/8/8/8/8 w - - 0 1', goal: 'mate2', category: 'calculo', level: 'Intermediário',
    lesson: 'A proximidade do rei permite fechar a rede de mate em dois lances.' },
  { title: 'Rede das negras', fen: '8/8/8/8/4q3/5k2/8/7K b - - 0 1', goal: 'mate2', category: 'calculo', level: 'Intermediário',
    lesson: 'Compare os lances de espera com os xeques e confira todas as fugas.' },
  { title: 'Torre e rei coordenados', fen: '7k/8/5K2/4R3/8/8/8/8 w - - 0 1', goal: 'mate2', category: 'calculo', level: 'Intermediário',
    lesson: 'O rei aliado controla casas de fuga e permite que a torre feche a rede de mate.' },
  { title: 'Garfo com xeque', fen: '8/4k1q1/8/8/3N4/8/K7/8 w - - 0 1', goal: 'fork', piece: 'n', targets: ['e7', 'g7'], category: 'tatica', level: 'Intermediário',
    lesson: 'O cavalo dá xeque e ataca a dama ao mesmo tempo.' },
  { title: 'Rei e torre sob ataque', fen: '4r1k1/8/8/3N4/8/8/K7/8 w - - 0 1', goal: 'fork', piece: 'n', targets: ['g8', 'e8'], category: 'tatica', level: 'Intermediário',
    lesson: 'O cavalo pode atacar o rei e a torre sem depender de uma linha aberta.' },
  { title: 'Raio do bispo', fen: '7k/r5q1/8/8/8/8/1B6/3R3K w - - 0 1', goal: 'fork', piece: 'b', targets: ['a7', 'g7'], category: 'tatica', level: 'Avançado',
    lesson: 'O bispo cria uma ameaça dupla na diagonal e conta com a proteção da torre.' },
  { title: 'Duas peças pesadas', fen: '6k1/1r3q2/8/8/2N5/8/8/7K w - - 0 1', goal: 'fork', piece: 'n', targets: ['b7', 'f7'], category: 'tatica', level: 'Intermediário',
    lesson: 'Um único salto cria ameaças sobre duas peças de alto valor.' },
  { title: 'Peão passado da coluna a', fen: '8/P7/2K5/7k/8/8/8/8 w - - 0 1', goal: 'promote', category: 'finais', level: 'Inicial',
    lesson: 'Um peão passado pode decidir o final quando o rei adversário está longe.' },
  { title: 'Promoção na borda', fen: '8/7P/5K1k/8/8/8/8/8 w - - 0 1', goal: 'promote', category: 'finais', level: 'Intermediário',
    lesson: 'Confira as casas controladas pelo rei antes de promover.' },
  { title: 'Peão central', fen: '8/3P4/4K3/8/5k2/8/8/8 w - - 0 1', goal: 'promote', category: 'finais', level: 'Inicial',
    lesson: 'O rei ativo ajuda a proteger o peão na chegada à última linha.' },
  { title: 'Promoção das negras', fen: '8/8/8/4K3/8/4k3/3p4/8 b - - 0 1', goal: 'promote', category: 'finais', level: 'Inicial',
    lesson: 'Observe a direção dos peões negros e o apoio do rei.' }
];

function positionFrom(moves) {
  const chess = new Chess();
  for (const san of moves.split(' ')) chess.move(san);
  return chess.fen();
}

const positions = [
  ['Pressão no centro', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3',
    'Considere como coordenar as peças e responder à pressão central. Compare trocas e avanços de peões.'],
  ['Estrutura de peões', 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4 b6',
    'Avalie a estrutura resultante de cada troca no centro e a atividade das peças.'],
  ['Espaço e contrajogo', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 e5 Nb3 Be6',
    'Procure uma casa útil para as peças e considere a reação central das negras.'],
  ['Centro avançado', 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6 d5 Ne7',
    'Com o centro fechado, compare os planos nas alas e a segurança do rei.'],
  ['Cadeia de peões', 'e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5 Be3 Nc6',
    'Identifique a base da cadeia de peões e as possíveis rupturas centrais.'],
  ['Desenvolvimento tranquilo', 'd4 d5 Nf3 Nf6 Bf4 e6 e3 c5 c3 Nc6 Nbd2 Bd6',
    'Avalie o desenvolvimento e o efeito das trocas na atividade das peças.'],
  ['Peças em coordenação', 'e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Bc5 c3 d6 O-O O-O',
    'Compare lances que melhoram a coordenação sem criar fraquezas desnecessárias.'],
  ['Recuperar material', 'd4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5 e3 e6 Bxc4 Bb4',
    'Antes de agir, examine as ameaças e a segurança das peças em ambos os lados.']
].map(([title, moves, lesson]) => ({
  title, fen: positionFrom(moves), goal: 'position', category: 'estrategia', level: 'Avançado', lesson
}));

const endgames = [
  { title: 'Torres ativas', fen: '8/5pk1/6p1/3R4/8/5PK1/6P1/3r4 w - - 0 1',
    lesson: 'Compare a atividade das torres e a segurança dos reis antes de trocar.' },
  { title: 'Rei e torre', fen: '8/6k1/5pp1/8/3R4/5PK1/6P1/1r6 w - - 0 1',
    lesson: 'Em finais de torres, a atividade e a posição dos reis merecem atenção especial.' },
  { title: 'Peças menores no final', fen: '8/5pk1/6p1/8/3N4/5PK1/6P1/7n w - - 0 1',
    lesson: 'Avalie casas fortes, peças soltas e possibilidades de troca.' },
  { title: 'Corrida de peões', fen: '8/2p3k1/1p3pp1/3P4/1P2P3/5PK1/8/8 w - - 0 1',
    lesson: 'Conte os tempos e compare a atividade dos reis antes de avançar um peão.' }
].map((exercise) => ({ ...exercise, goal: 'position', category: 'finais', level: 'Avançado' }));

const escortStudies = [
  { title: 'Escolta na coluna d', fen: '8/8/3P4/4K1k1/8/8/8/8 w - - 0 1' },
  { title: 'A corrida da coluna c', fen: '8/8/2P2k2/3K4/8/8/8/8 w - - 0 1' },
  { title: 'Escolta das negras', fen: '8/8/8/8/4k1K1/3p4/8/8 b - - 0 1' },
  { title: 'Peão da coluna e', fen: '8/8/4P3/3K1k2/8/8/8/8 w - - 0 1' }
].map((exercise) => ({
  ...exercise, goal: 'escort', category: 'finais', level: 'Intermediário',
  lesson: 'Conte os tempos até a promoção e verifique se o rei adversário pode capturar o peão ou a peça promovida.'
}));

export const exercises = [
  ...basics.map((exercise, index) => ({
    ...exercise, category: index < 4 ? 'calculo' : 'fundamentos', level: 'Inicial'
  })),
  ...additions, ...positions, ...endgames, ...escortStudies
].map((exercise, index) => ({ ...exercise, id: 'e' + String(index + 1).padStart(2, '0') }));

export function satisfiesGoal(chess, move, exercise) {
  if (exercise.goal === 'capture') return Boolean(move.captured) && move.to === exercise.target;
  chess.move(move);
  let result;
  if (exercise.goal === 'mate' || exercise.goal === 'mate2') result = chess.isCheckmate();
  else if (exercise.goal === 'promote') {
    chess.undo();
    return safePromotion(chess, move);
  } else if (exercise.goal === 'fork') {
    result = (!exercise.piece || move.piece === exercise.piece) && exercise.targets.every((square) => {
      const target = chess.get(square);
      return target && target.color !== move.color && chess.attackers(square, move.color).includes(move.to);
    });
  } else result = false;
  chess.undo();
  return result;
}

// Procura todas as chaves que garantem mate na jogada seguinte contra qualquer defesa.
export function mateInTwoKeys(chess) {
  return chess.moves({ verbose: true }).filter((first) => {
    chess.move(first);
    let forced = chess.isCheckmate();
    if (!forced) {
      const replies = chess.moves();
      forced = replies.length > 0 && replies.every((reply) => {
        chess.move(reply);
        const mate = chess.moves().some((san) => san.endsWith('#'));
        chess.undo();
        return mate;
      });
    }
    chess.undo();
    return forced;
  }).map(({ from, to, promotion }) => ({ from, to, promotion }));
}

export function objectiveMoves(exercise) {
  const chess = new Chess(exercise.fen);
  if (exercise.goal === 'mate2') return mateInTwoKeys(chess);
  if (exercise.goal === 'escort') return promotionKeys(chess);
  if (exercise.goal === 'position') return [];
  return chess.moves({ verbose: true }).filter((move) => satisfiesGoal(chess, move, exercise))
    .map(({ from, to, promotion }) => ({ from, to, promotion }));
}
