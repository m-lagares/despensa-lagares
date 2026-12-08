// Catálogo pré-definido da lista de compras (estilo Bring), na ordem lógica do mercado.
export const SECOES = [
  { id: 'hortifruti', nome: 'Hortifruti', icone: '🥬', itens: [
    ['Banana','🍌'],['Maçã','🍎'],['Laranja','🍊'],['Limão','🍋'],['Mamão','🥭'],['Manga','🥭'],['Abacaxi','🍍'],['Melancia','🍉'],['Melão','🍈'],['Uva','🍇'],['Morango','🍓'],['Pera','🍐'],['Abacate','🥑'],['Kiwi','🥝'],['Coco','🥥'],
    ['Tomate','🍅'],['Cebola','🧅'],['Alho','🧄'],['Batata','🥔'],['Batata-doce','🍠'],['Mandioca','🥔'],['Cenoura','🥕'],['Beterraba','🫜'],['Abobrinha','🥒'],['Abóbora','🎃'],['Pepino','🥒'],['Pimentão','🫑'],['Berinjela','🍆'],['Chuchu','🥒'],['Quiabo','🌿'],['Milho verde','🌽'],['Brócolis','🥦'],['Couve-flor','🥦'],['Cogumelo','🍄'],['Gengibre','🫚'],['Pimenta','🌶️'],
    ['Alface','🥬'],['Rúcula','🥬'],['Couve','🥬'],['Espinafre','🥬'],['Repolho','🥬'],['Agrião','🥬'],['Cheiro-verde','🌿'],['Manjericão','🌿'],['Hortelã','🌿'],['Ovos','🥚']
  ]},
  { id: 'padaria', nome: 'Padaria', icone: '🥖', itens: [
    ['Pão francês','🥖'],['Pão de forma','🍞'],['Pão sem glúten','🍞'],['Pão de queijo','🧀'],['Bisnaguinha','🥐'],['Torrada','🍞'],['Bolo','🍰'],['Croissant','🥐'],['Tortilha / wrap','🫓']
  ]},
  { id: 'carnes', nome: 'Carnes e peixes', icone: '🥩', itens: [
    ['Carne moída','🥩'],['Bife','🥩'],['Picanha','🥩'],['Costela','🍖'],['Frango (peito)','🍗'],['Frango (coxa)','🍗'],['Linguiça','🌭'],['Bacon','🥓'],['Carne de porco','🥩'],['Peixe','🐟'],['Salmão','🐟'],['Camarão','🦐'],['Hambúrguer','🍔'],['Salsicha','🌭']
  ]},
  { id: 'frios', nome: 'Frios e laticínios', icone: '🧀', itens: [
    ['Leite','🥛'],['Leite sem lactose','🥛'],['Iogurte','🍶'],['Queijo muçarela','🧀'],['Queijo prato','🧀'],['Queijo parmesão','🧀'],['Requeijão','🧀'],['Cream cheese','🧀'],['Manteiga','🧈'],['Margarina','🧈'],['Creme de leite','🥛'],['Leite condensado','🥫'],['Presunto','🍖'],['Peito de peru','🍖'],['Salame','🍖']
  ]},
  { id: 'mercearia', nome: 'Mercearia', icone: '🍚', itens: [
    ['Arroz','🍚'],['Feijão','🫘'],['Lentilha','🫘'],['Grão-de-bico','🫘'],['Macarrão','🍝'],['Macarrão instantâneo','🍜'],['Nhoque','🥟'],['Farinha de trigo','🌾'],['Farinha de mandioca','🌾'],['Flocão de milho','🌽'],['Polenta','🌽'],['Fubá','🌽'],['Aveia','🌾'],['Granola','🥣'],['Tapioca','🫓'],['Milho de pipoca','🍿'],['Açúcar','🧂'],['Adoçante','🧂'],['Café','☕'],['Café solúvel','☕'],['Chá','🍵'],['Achocolatado','🍫'],['Cacau em pó','🍫'],['Cereal matinal','🥣'],['Óleo','🫗'],['Azeite','🫒'],['Vinagre','🫗'],['Atum','🐟'],['Sardinha','🐟'],['Milho em conserva','🌽'],['Ervilha','🫛'],['Tomate pelado','🥫'],['Extrato de tomate','🥫'],['Passata','🥫'],['Batata palha','🍟'],['Biscoito','🍪'],['Bolacha recheada','🍪'],['Pasta de amendoim','🥜'],['Castanhas','🥜'],['Mel','🍯'],['Geleia','🍯'],['Chocolate','🍫'],['Bala / goma','🍬']
  ]},
  { id: 'temperos', nome: 'Molhos e temperos', icone: '🧂', itens: [
    ['Sal','🧂'],['Pimenta-do-reino','🌶️'],['Orégano','🌿'],['Páprica','🌶️'],['Cominho','🌿'],['Caldo / tempero pronto','🧂'],['Molho de tomate','🥫'],['Ketchup','🍅'],['Mostarda','🌭'],['Maionese','🥚'],['Shoyu','🍶'],['Molho inglês','🍶'],['Molho de pimenta','🌶️'],['Chimichurri','🌿']
  ]},
  { id: 'congelados', nome: 'Congelados', icone: '🧊', itens: [
    ['Pizza congelada','🍕'],['Lasanha','🍝'],['Batata congelada','🍟'],['Legumes congelados','🥦'],['Sorvete','🍨'],['Polpa de fruta','🧊'],['Gelo','🧊'],['Açaí','🫐']
  ]},
  { id: 'bebidas', nome: 'Bebidas', icone: '🥤', itens: [
    ['Água','💧'],['Água com gás','💧'],['Água de coco','🥥'],['Suco','🧃'],['Refrigerante','🥤'],['Refrigerante zero','🥤'],['Energético','⚡'],['Cerveja','🍺'],['Cerveja sem álcool','🍺'],['Vinho','🍷'],['Destilado','🥃'],['Chá gelado','🧋']
  ]},
  { id: 'limpeza', nome: 'Limpeza', icone: '🧽', itens: [
    ['Detergente','🧴'],['Sabão em pó','🧺'],['Sabão líquido','🧺'],['Amaciante','🧺'],['Água sanitária','🧴'],['Desinfetante','🧴'],['Multiuso','🧴'],['Limpa-vidros','🪟'],['Esponja','🧽'],['Pano de chão','🧻'],['Pano de prato','🧻'],['Saco de lixo','🗑️'],['Papel toalha','🧻'],['Filme PVC','🎞️'],['Papel alumínio','🎞️'],['Luva','🧤'],['Álcool','🧴'],['Lustra-móveis','🧴'],['Tira-manchas','🧺']
  ]},
  { id: 'higiene', nome: 'Higiene pessoal', icone: '🧼', itens: [
    ['Papel higiênico','🧻'],['Sabonete','🧼'],['Sabonete líquido','🧴'],['Shampoo','🧴'],['Condicionador','🧴'],['Creme de cabelo','🧴'],['Pasta de dente','🪥'],['Escova de dente','🪥'],['Fio dental','🦷'],['Enxaguante bucal','🦷'],['Desodorante','🧴'],['Hidratante','🧴'],['Protetor solar','☀️'],['Absorvente','🩷'],['Lâmina de barbear','🪒'],['Algodão','☁️'],['Cotonete','🦯'],['Lenço umedecido','🧻']
  ]},
  { id: 'outros', nome: 'Outros', icone: '📦', itens: [
    ['Pilhas','🔋'],['Lâmpada','💡'],['Vela','🕯️'],['Ração pet','🐾'],['Areia de gato','🐈'],['Remédio','💊'],['Flores','💐'],['Carvão','🔥']
  ]}
];

// Grade de ícones genéricos para itens personalizados
export const ICONES = ['🛒','📦','🥫','🫙','🧂','🍶','🧴','🧽','🧻','🍞','🥖','🧀','🥚','🥛','🍖','🥩','🍗','🐟','🦐','🍚','🍝','🍜','🫘','🌾','🌽','🥔','🥕','🧅','🧄','🍅','🥬','🥦','🍄','🌶️','🫑','🍎','🍌','🍊','🍋','🍇','🍓','🍉','🥑','🥥','🍫','🍪','🍬','🍯','🥜','☕','🍵','🧃','🥤','🍺','🍷','💧','🧊','🍦','🍕','🍔','🌭','🥗','🧼','🪥','🧺','🗑️','💊','🔋','💡','🐾','🌿','🎉','✈️','🏕️'];

export const LOCAIS = ['Armário','Geladeira','Freezer','Despensa','Lavanderia','Banheiro','Outro'];
export const GRUPOS = { 'Alimentação': ['Despensa','Geladeira','Freezer','Hortifruti','Proteínas','Mercearia e outros','Bebidas'], 'Limpeza': ['Lavanderia','Cozinha','Banheiro','Limpeza geral'], 'Higiene pessoal': ['Cabelos','Corpo','Higiene bucal','Cuidados pessoais'] };
export const UNIDADES = ['un','g','kg','ml','L','pct','cx','lata'];
