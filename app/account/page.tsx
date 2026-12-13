import Link from "next/link";
import {headers} from "next/headers";
import {chatGPTSignInPath,chatGPTSignOutPath} from "@/app/chatgpt-auth";
import SiteNavigation from "@/components/site-navigation";
import {accountEnabled,customerEmail} from "@/lib/customer-account-policy";
import OrderAccount from "./order-account";
import ProAccount from "./pro-account";
import {proAccountEnabled} from "@/lib/pro-account-policy";
import AccountEditPanel from "./account-edit";
import MembershipPanel from "./membership-panel";
import {membershipEnabled} from "@/lib/membership-policy";
import {editPilotEnabled} from "@/lib/account-edit-policy";
import styles from "./account.module.css";
export const dynamic="force-dynamic";
export const metadata={title:"Your KALËTHON account",robots:{index:false,follow:false}};
export default async function AccountPage(){
 const enabled=accountEnabled(process.env),email=enabled?customerEmail((await headers()).get("oai-authenticated-user-email")):null;
 return <main className={styles.page}><SiteNavigation/><section className={styles.shell}><div className={styles.hero}><p>Client services / Private account</p><h1>Your <em>KALËTHON.</em></h1><p>Retail order history, fulfilment updates, return enquiries and professional services in one place.</p></div>
 {!enabled?<section className={styles.panel}><h2>Personal service</h2><p>Online order history is not currently available. Our client services team can help with an existing order, delivery or return.</p><Link className={styles.action} href="/contact">Contact client services ↗</Link></section>:!email?<section className={styles.panel}><h2>Sign in to your account</h2><p>Use the same verified email address as your order. Order details are never shown solely from a supplied order number or email address.</p><a className={styles.action} href={chatGPTSignInPath("/account")}>Sign in securely ↗</a></section>:<><div className={styles.top}><p>Private order history · orders matched to your verified email.</p><a href={chatGPTSignOutPath("/")}>Sign out</a></div><div className={styles.sections}><OrderAccount/>{proAccountEnabled(process.env)&&<ProAccount/>}{editPilotEnabled(process.env)&&<AccountEditPanel/>}{membershipEnabled(process.env)&&<MembershipPanel/>}</div></>}
 <div className={styles.foot}><Link href="/contact">Order support ↗</Link><Link href="/legal/returns-and-refunds">Returns policy ↗</Link><Link href="/legal/privacy-policy">Privacy ↗</Link></div></section></main>;
}
