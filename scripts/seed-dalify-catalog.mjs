import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const store = process.env.SHOPIFY_STORE || "erde1f-9h.myshopify.com";
const products = JSON.parse(readFileSync("data/dalify-products.json", "utf8"));
const tmp = mkdtempSync(join(tmpdir(), "dalify-catalog-"));

const collectionHandles = {
  "Dalify Catalog": "dalify-catalog",
  "Featured Products": "featured-products",
  Pulses: "pulses",
  Grains: "grains",
  "Regional Highlights": "regional-highlights",
  Spices: "spices"
};

const collectionDescriptions = {
  "Dalify Catalog": "Organic pulses, grains, spices, and pantry staples from Dalify.",
  "Featured Products": "Priced products from the Dalify flyer.",
  Pulses: "Organic dals and pulses for everyday Indian cooking.",
  Grains: "Organic grains, rice, flour, and dalia.",
  "Regional Highlights": "Regional staples featured by Dalify.",
  Spices: "Organic spices and pantry condiments from Dalify."
};

const collectionCreate = `
mutation CollectionCreate($input: CollectionInput!) {
  collectionCreate(input: $input) {
    collection { id title handle }
    userErrors { field message }
  }
}`;

const collectionFind = `
query CollectionFind($query: String!) {
  collections(first: 1, query: $query) {
    nodes { id title handle }
  }
}`;

const productSet = `
mutation ProductSet($input: ProductSetInput!, $identifier: ProductSetIdentifiers!) {
  productSet(input: $input, identifier: $identifier, synchronous: true) {
    product { id title handle status }
    userErrors { field message }
  }
}`;

function execute(query, variables, allowMutations = false) {
  const queryFile = join(tmp, `query-${Math.random().toString(36).slice(2)}.graphql`);
  const variableFile = join(tmp, `vars-${Math.random().toString(36).slice(2)}.json`);
  const outputFile = join(tmp, `out-${Math.random().toString(36).slice(2)}.json`);

  writeFileSync(queryFile, query);
  writeFileSync(variableFile, JSON.stringify(variables, null, 2));

  const args = [
    "store",
    "execute",
    `--store=${store}`,
    "--query-file",
    queryFile,
    "--variable-file",
    variableFile,
    "--json",
    "--output-file",
    outputFile
  ];

  if (allowMutations) {
    args.push("--allow-mutations");
  }

  execFileSync("shopify", args, { stdio: "inherit" });
  return JSON.parse(readFileSync(outputFile, "utf8"));
}

function collectUserErrors(payload) {
  const root = Object.values(payload).find((value) => value?.userErrors);
  return root?.userErrors ?? [];
}

function assertNoErrors(action, payload) {
  const errors = collectUserErrors(payload);
  if (errors.length > 0) {
    throw new Error(`${action} failed: ${JSON.stringify(errors)}`);
  }
}

function optionName(product) {
  return product.weight ? "Weight" : "Pack";
}

function optionValue(product) {
  return product.weight || "Default";
}

const collectionIds = new Map();

for (const [title, handle] of Object.entries(collectionHandles)) {
  const found = execute(collectionFind, { query: `handle:${handle}` });
  const existing = found.collections.nodes[0];

  if (existing) {
    collectionIds.set(title, existing.id);
    console.log(`Using collection: ${existing.title}`);
    continue;
  }

  const created = execute(
    collectionCreate,
    {
      input: {
        title,
        handle,
        descriptionHtml: `<p>${collectionDescriptions[title]}</p>`
      }
    },
    true
  );

  assertNoErrors(`Create collection ${title}`, created);
  collectionIds.set(title, created.collectionCreate.collection.id);
  console.log(`Created collection: ${title}`);
}

for (const product of products) {
  const collections = product.collections
    .map((title) => collectionIds.get(title))
    .filter(Boolean);

  const input = {
    title: product.title,
    handle: product.handle,
    vendor: "Dalify",
    productType: product.type,
    status: product.status,
    tags: [
      "Dalify",
      "Organic",
      product.type,
      product.price ? "Flyer priced" : "Price pending"
    ],
    descriptionHtml: `<p>Organic ${product.title.toLowerCase()} from Dalify. ${product.weight ? `Flyer pack size: ${product.weight}.` : "Price and pack size to be updated from Shopify admin."}</p>`,
    collections,
    productOptions: [
      {
        name: optionName(product),
        values: [{ name: optionValue(product) }]
      }
    ],
    variants: [
      {
        price: product.price || "0.00",
        taxable: true,
        optionValues: [
          {
            optionName: optionName(product),
            name: optionValue(product)
          }
        ]
      }
    ]
  };

  const result = execute(productSet, { input, identifier: { handle: product.handle } }, true);
  assertNoErrors(`Upsert product ${product.title}`, result);
  console.log(`${product.status === "ACTIVE" ? "Active" : "Draft"} product: ${product.title}`);
}

console.log(`Seeded ${products.length} Dalify products into ${store}.`);
