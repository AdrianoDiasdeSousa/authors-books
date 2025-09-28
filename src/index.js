// src/index.js
import { PrismaClient, Prisma } from "@prisma/client";
const prisma = new PrismaClient();

const isNumeric = (v) => /^\d+$/.test(String(v));

function toDateOrThrow(v) {
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) throw new Error(`Data inválida: ${v}`);
  return d;
}

async function createAuthorWithBooks({ name, email, books }) {
  const autor = await prisma.author.create({
    data: {
      name,
      email,
      books: {
        create: books.map((b) => ({
          ...b,
          publishedAt: toDateOrThrow(b.publishedAt),
        })),
      },
    },
    include: { books: true },
  });
  console.log("Autor e livros criados:");
  console.dir(autor, { depth: null });
}

async function addBookToAuthor({ emailOrId, title, publishedAt }) {
  const where = isNumeric(emailOrId)
    ? { id: Number(emailOrId) }
    : { email: String(emailOrId) };

  const livro = await prisma.book.create({
    data: {
      title,
      publishedAt: toDateOrThrow(publishedAt),
      author: { connect: where },
    },
    include: { author: true },
  });
  console.log("Livro adicionado:");
  console.dir(livro, { depth: null });
}

async function deleteAuthor({ idOrEmail }) {
  const where = isNumeric(idOrEmail)
    ? { id: Number(idOrEmail) }
    : { email: String(idOrEmail) };

  // Busca pra mostrar o que será apagado
  const autor = await prisma.author.findFirst({
    where,
    include: { books: true },
  });
  if (!autor) {
    console.log("Autor não encontrado.");
    return;
  }

  const excluido = await prisma.author.delete({ where: { id: autor.id } });
  console.log("Autor excluído:", {
    id: excluido.id,
    name: excluido.name,
    email: excluido.email,
  });
}

async function listAuthors() {
  const autores = await prisma.author.findMany({
    include: { books: true },
    orderBy: { id: "asc" },
  });
  console.dir(autores, { depth: null });
}

async function listBooks() {
  const livros = await prisma.book.findMany({
    include: { author: true },
    orderBy: { id: "asc" },
  });
  console.dir(livros, { depth: null });
}

const [, , action, ...args] = process.argv;

async function main() {
  switch (action) {
    case "create": {
      await createAuthorWithBooks({
        name: "Adriano Dias de Sousa",
        email: "adriano@example.com", // troque se já existir
        books: [
          { title: "Robson Crosué", publishedAt: "1719-01-01" },
          { title: "Montanha Encantada", publishedAt: "1933-01-01" },
        ],
      });
      break;
    }

    case "add": {
      // node src/index.js add <id|email> "<titulo>" 2024-01-01
      const [emailOrId, title, publishedAt] = args;
      if (!emailOrId || !title || !publishedAt) {
        console.log(
          'Uso: node src/index.js add <id|email> "<titulo>" AAAA-MM-DD'
        );
        break;
      }
      await addBookToAuthor({ emailOrId, title, publishedAt });
      break;
    }

    case "delete": {
      // node src/index.js delete <id|email>
      const [idOrEmail] = args;
      if (!idOrEmail) {
        console.log("Uso: node src/index.js delete <id|email>");
        break;
      }
      await deleteAuthor({ idOrEmail });
      break;
    }

    case "list:authors":
      await listAuthors();
      break;

    case "list:books":
      await listBooks();
      break;

    default:
      console.log(`
Uso:
  node src/index.js create
  node src/index.js add <id|email> "<titulo>" AAAA-MM-DD
  node src/index.js delete <id|email>
  node src/index.js list:authors
  node src/index.js list:books
`);
  }
}

main()
  .catch((e) => {
    if (e instanceof Prisma.PrismaClientKnownRequestError) {
      if (e.code === "P2002") {
        console.error(
          "Erro: valor único duplicado (provavelmente email). Troque o email."
        );
      } else if (e.code === "P2025") {
        console.error("Registro não encontrado para a operação.");
      } else {
        console.error(`Prisma error ${e.code}:`, e.meta ?? e.message);
      }
    } else {
      console.error(e);
    }
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
