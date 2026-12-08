import remarkValidateLinks from "remark-validate-links";

// remark-validate-links は既定で git のリモートからリポジトリを推測し、そのホストの URL へのリンクも検査する。repository: false で推測を止める
export default {
  plugins: [[remarkValidateLinks, { repository: false }]],
};
