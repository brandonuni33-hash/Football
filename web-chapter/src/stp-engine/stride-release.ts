import {selectAssets, type Registry, type Selection} from './registry'

export const release={
 actor:'yanis-studio-05', revision:'05.1', pack:'course-appuis', revisionPack:'06.2',
 rig:'stp-humanoid/yup-zforward/1',
 actorHash:'0e5ca457882821f791cff98966f6eacd338265647f877daa849e67bc2af69230',
 packHash:'b0775b44508775393861acd6f2664a27658ebade6812cd8ba49fe9a1c60e6531',
 proxyHash:'98cc93ed5ca167da155a5ddfe942d91069cc0614ccbe574a55a34d481e215469'
} as const
export function pinnedSelection(reg:Registry):Selection{
 const {actor,pack}=selectAssets(reg,release.actor,release.pack)
 if(reg.channel!=='candidate'||actor.version!==release.revision||actor.rig!==release.rig||
    actor.sha256!==release.actorHash||pack?.version!==release.revisionPack||pack.sha256!==release.packHash||pack.published)
   throw Error('Version de Yanis ou pack de course incompatible')
 return {actor,pack,channel:'candidate'}
}
