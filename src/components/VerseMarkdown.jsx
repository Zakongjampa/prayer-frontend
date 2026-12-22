import ReactMarkdown from "react-markdown";

const verseParagraphStyle = {
  whiteSpace: "pre-line",
  lineHeight: 1.5,
  marginTop: 0,
  marginBottom: "2.2em",
};

const verseComponents = {
  p: ({ children }) => <p style={verseParagraphStyle}>{children}</p>,
};

export default function VerseMarkdown({ children }) {
  return <ReactMarkdown components={verseComponents}>{children}</ReactMarkdown>;
}
