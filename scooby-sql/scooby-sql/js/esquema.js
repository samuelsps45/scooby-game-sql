/* ESQUEMAS: o banco começa quase vazio (o laboratório foi devastado) e o jogador reconstrói as tabelas.
   Ao concluir o Nível 1, o backup do museu devolve os registros (todos fictícios). */
'use strict';

const ESQUEMA_INICIAL = `
CREATE TABLE diario_laboratorio (id INTEGER PRIMARY KEY, pagina INTEGER, anotacao TEXT);
INSERT INTO diario_laboratorio VALUES
  (1,1,'O banco de dados do Museu Blackwood foi apagado esta noite. Restam apenas estas páginas.'),
  (2,2,'Tabelas perdidas: suspeitos, pistas e acessos. Reconstrua-as e o backup volta.'),
  (3,3,'Quem apagou tudo usava luvas com tinta azul fosforescente.');`;

/* Executado pelo jogo quando as tabelas suspeitos, pistas e acessos estiverem reconstruídas. */
const ESQUEMA_BACKUP = `
CREATE TABLE arquivos (
  id INTEGER PRIMARY KEY, titulo TEXT NOT NULL, sala TEXT, ano INTEGER, valor REAL, situacao TEXT);
INSERT INTO suspeitos (id, nome, profissao, status) VALUES
  (1,'Eleanor Voss','curadora','investigado'),
  (2,'Silas Crane','restaurador','investigado'),
  (3,'Margot Finch','bibliotecária','investigado'),
  (4,'Winston Hale','vigia noturno','investigado'),
  (5,'Dr. Alaric Moon','historiador','investigado'),
  (6,'Beatrice Lowe','guia','investigado'),
  (7,'Tobias Reed','zelador','investigado');
INSERT INTO pistas (id, descricao, local, suspeito_id) VALUES
  (1,'Pegadas com tinta azul','Sala de Restauro',2),
  (2,'Chave mestra perdida','Sala de Segurança',4),
  (3,'Luva de algodão com tinta azul','Sala de Restauro',2),
  (4,'Pó luminoso de tinta fosforescente','Galeria Norte',2),
  (5,'Bilhete: encontre-me à meia-noite','Biblioteca',3),
  (6,'Lanterna quebrada','Galeria Norte',7),
  (7,'Lupa de latão','Biblioteca',5),
  (8,'Fio de lã vermelho','Salão Principal',6),
  (9,'Pegada com tinta azul','Galeria Norte',2),
  (10,'Cópia da chave do arquivo','Sala de Restauro',2);
INSERT INTO acessos (id, suspeito_id, sala, horario) VALUES
  (1,4,'Sala de Segurança','22:00'),(2,2,'Sala de Restauro','21:30'),(3,2,'Arquivo Geral','23:10'),
  (4,2,'Galeria Norte','23:40'),(5,3,'Biblioteca','22:15'),(6,7,'Galeria Norte','22:45'),
  (7,4,'Galeria Norte','23:20'),(8,2,'Arquivo Geral','00:05'),(9,5,'Biblioteca','21:50'),
  (10,6,'Salão Principal','21:00'),(11,2,'Sala de Restauro','00:30'),(12,1,'Salão Principal','21:15'),
  (13,3,'Arquivo Geral','23:00'),(14,4,'Arquivo Geral','00:10');
INSERT INTO arquivos VALUES
  (1,'Mapa dos Túneis','Arquivo Geral',1887,9500,'desaparecido'),
  (2,'Diário do Fundador','Arquivo Geral',1902,15000,'desaparecido'),
  (3,'Retrato de Lady Blackwood','Galeria Norte',1871,42000,'guardado'),
  (4,'Planta da Mansão','Arquivo Geral',1890,7200,'desaparecido'),
  (5,'Catálogo de Joias','Biblioteca',1925,3100,'guardado'),
  (6,'Carta Secreta','Biblioteca',1899,18000,'desaparecido'),
  (7,'Relógio do Salão','Salão Principal',1850,5000,'guardado'),
  (8,'Livro de Visitas','Salão Principal',1930,800,'guardado');`;
