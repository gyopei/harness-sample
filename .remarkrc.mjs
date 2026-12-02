import remarkValidateLinks from "remark-validate-links";

// リンク先のファイルと見出しのアンカーだけを検査する。外部の URL は検査しない。
// repository: false は、GitHub の URL への変換をしないため（リモートに依存させない）。
export default {
  plugins: [[remarkValidateLinks, { repository: false }]],
};
